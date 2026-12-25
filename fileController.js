const mongoose = require('mongoose');
const File = require('../models/File');
const FileVersion = require('../models/FileVersion');
const Folder = require('../models/Folder');
const ShareLink = require('../models/ShareLink');
const {
  getFileExtension,
  sanitizeFilename,
  getFileTypeMeta,
  getCanonicalMime,
  formatContentDisposition,
} = require('../utils/fileTypes');
const { sha256, escapeRegex, formatBytes } = require('../utils/formatters');
const { fileUpdateSchema } = require('../utils/validators');
const { uploadBuffer, getFileStream, deleteFromStorage } = require('../services/storageService');
const { reserveQuota, releaseQuota } = require('../services/quotaService');
const { logActivity } = require('../services/activityService');
const { serializeOrg } = require('./authController');

function enrichFile(file) {
  const meta = getFileTypeMeta(file.extension);
  return {
    ...file,
    previewable: Boolean(meta?.previewable),
    previewMode: meta?.previewMode || 'none',
  };
}

/**
 * GET /api/files
 * Supports: folderId, search, type (extension or category), starred, trash, sortBy, sortOrder, page, limit
 */
async function listFiles(req, res, next) {
  try {
    const {
      folderId,
      search,
      type,
      starred,
      trash,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = '1',
      limit = '50',
    } = req.query;

    const filter = {
      organizationId: req.tenantId,
      isDeleted: trash === 'true',
    };

    const hasSearch = Boolean(search && String(search).trim());
    if (hasSearch) {
      const regex = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      filter.$or = [{ displayName: regex }, { originalName: regex }, { tags: regex }];
    }

    if (type && type !== 'all') {
      const normalized = String(type).toLowerCase().trim();
      const categories = ['document', 'spreadsheet', 'presentation', 'image', 'text', 'archive'];
      if (categories.includes(normalized)) {
        filter.category = normalized;
      } else if (normalized === 'jpg') {
        filter.extension = { $in: ['jpg', 'jpeg'] };
      } else {
        filter.extension = normalized;
      }
    }

    if (starred === 'true') {
      filter.isStarred = true;
    } else if (trash !== 'true' && !hasSearch && (!type || type === 'all')) {
      if (folderId === 'root' || !folderId) {
        filter.folderId = null;
      } else if (folderId === 'all') {
        // show across all folders
      } else if (mongoose.isValidObjectId(folderId)) {
        filter.folderId = folderId;
      }
    } else if (folderId && folderId !== 'all' && folderId !== 'root' && mongoose.isValidObjectId(folderId)) {
      filter.folderId = folderId;
    }

    const allowedSortFields = {
      createdAt: 'createdAt',
      updatedAt: 'updatedAt',
      name: 'displayName',
      displayName: 'displayName',
      size: 'sizeBytes',
      sizeBytes: 'sizeBytes',
      downloads: 'downloadCount',
    };
    const sortField = allowedSortFields[sortBy] || 'createdAt';
    const sortDir = sortOrder === 'asc' ? 1 : -1;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

    const [files, total] = await Promise.all([
      File.find(filter)
        .select('-storagePublicId -storageUrl -__v')
        .populate('uploadedBy', 'name email avatarColor role')
        .populate('lastModifiedBy', 'name email avatarColor role')
        .populate('folderId', 'name color')
        .sort({ [sortField]: sortDir, _id: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      File.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      files: files.map(enrichFile),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/files/upload
 */
async function uploadFile(req, res, next) {
  let reservedBytes = 0;
  let uploadedAsset = null;

  try {
    const rawFile = req.file;
    const originalName = sanitizeFilename(rawFile.originalname);
    const extension = getFileExtension(originalName);
    const typeMeta = getFileTypeMeta(extension);
    const canonicalMime = getCanonicalMime(extension, rawFile.mimetype);

    const folderId = req.body.folderId && req.body.folderId !== 'root' ? req.body.folderId : null;
    if (folderId) {
      if (!mongoose.isValidObjectId(folderId)) {
        return res.status(400).json({
          success: false,
          code: 'INVALID_FOLDER_ID',
          message: 'Invalid target folder.',
        });
      }
      const folder = await Folder.findOne({
        _id: folderId,
        organizationId: req.tenantId,
        isDeleted: false,
      });
      if (!folder) {
        return res.status(404).json({
          success: false,
          code: 'FOLDER_NOT_FOUND',
          message: 'Target folder not found in your organization.',
        });
      }
    }

    // 1. Atomically reserve quota BEFORE uploading to Cloudinary
    const reservedOrg = await reserveQuota(req.tenantId, rawFile.size);
    if (!reservedOrg) {
      const available = Math.max(0, req.organization.storageQuotaBytes - req.organization.storageUsedBytes);
      return res.status(413).json({
        success: false,
        code: 'QUOTA_EXCEEDED',
        message: `Storage quota exceeded. Need ${formatBytes(rawFile.size)}, but only ${formatBytes(available)} is available.`,
      });
    }
    reservedBytes = rawFile.size;

    // 2. Upload to cloud storage (Cloudinary or local dev provider)
    uploadedAsset = await uploadBuffer({
      buffer: rawFile.buffer,
      organizationId: req.tenantId,
      extension,
      resourceType: typeMeta.resourceType,
      originalName,
    });

    const displayName = req.body.displayName
      ? sanitizeFilename(req.body.displayName)
      : originalName;

    const tags = req.body.tags
      ? String(req.body.tags)
          .split(',')
          .map((t) => t.trim().slice(0, 32))
          .filter(Boolean)
          .slice(0, 10)
      : [];

    const description = String(req.body.description || '').trim().slice(0, 500);
    const changeNote = String(req.body.changeNote || 'Initial upload').trim().slice(0, 300);

    // 3. Persist file metadata & initial version v1
    const fileDoc = await File.create({
      organizationId: req.tenantId,
      folderId,
      originalName,
      displayName,
      extension,
      mimeType: canonicalMime,
      category: typeMeta.category,
      sizeBytes: rawFile.size,
      totalVersionBytes: rawFile.size,
      storageProvider: uploadedAsset.storageProvider,
      storagePublicId: uploadedAsset.storagePublicId,
      storageUrl: uploadedAsset.storageUrl,
      resourceType: uploadedAsset.resourceType,
      currentVersion: 1,
      versionCount: 1,
      description,
      tags,
      uploadedBy: req.user._id,
      lastModifiedBy: req.user._id,
    });

    await FileVersion.create({
      organizationId: req.tenantId,
      fileId: fileDoc._id,
      versionNumber: 1,
      originalName,
      extension,
      mimeType: canonicalMime,
      sizeBytes: rawFile.size,
      storageProvider: uploadedAsset.storageProvider,
      storagePublicId: uploadedAsset.storagePublicId,
      storageUrl: uploadedAsset.storageUrl,
      resourceType: uploadedAsset.resourceType,
      checksum: sha256(rawFile.buffer),
      changeNote,
      uploadedBy: req.user._id,
    });

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'FILE_UPLOADED',
      targetType: 'file',
      targetId: fileDoc._id,
      targetName: fileDoc.displayName,
      details: `Uploaded ${fileDoc.displayName} (${formatBytes(fileDoc.sizeBytes)})`,
      metadata: { extension, sizeBytes: fileDoc.sizeBytes },
    });

    const populated = await File.findById(fileDoc._id)
      .select('-storagePublicId -storageUrl -__v')
      .populate('uploadedBy', 'name email avatarColor role')
      .populate('lastModifiedBy', 'name email avatarColor role')
      .populate('folderId', 'name color')
      .lean();

    return res.status(201).json({
      success: true,
      message: `"${fileDoc.displayName}" uploaded successfully.`,
      file: enrichFile(populated),
      organization: serializeOrg(reservedOrg),
    });
  } catch (err) {
    // Roll back quota and uploaded asset if anything failed
    if (reservedBytes > 0) {
      await releaseQuota(req.tenantId, reservedBytes).catch(() => {});
    }
    if (uploadedAsset) {
      await deleteFromStorage(uploadedAsset).catch(() => {});
    }
    return next(err);
  }
}

/**
 * GET /api/files/:fileId
 */
async function getFileDetails(req, res, next) {
  try {
    const file = await File.findOne({
      _id: req.params.fileId,
      organizationId: req.tenantId,
    })
      .select('-storagePublicId -storageUrl -__v')
      .populate('uploadedBy', 'name email avatarColor role designation')
      .populate('lastModifiedBy', 'name email avatarColor role designation')
      .populate('folderId', 'name color')
      .lean();

    if (!file) {
      return res.status(404).json({
        success: false,
        code: 'FILE_NOT_FOUND',
        message: 'File not found in your organization.',
      });
    }

    const shareCount = await ShareLink.countDocuments({
      organizationId: req.tenantId,
      fileId: file._id,
      isRevoked: false,
    });

    return res.json({
      success: true,
      file: { ...enrichFile(file), activeShareCount: shareCount },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/files/:fileId
 */
async function updateFile(req, res, next) {
  try {
    const data = fileUpdateSchema.parse(req.body);
    const file = await File.findOne({
      _id: req.params.fileId,
      organizationId: req.tenantId,
      isDeleted: false,
    });

    if (!file) {
      return res.status(404).json({
        success: false,
        code: 'FILE_NOT_FOUND',
        message: 'File not found.',
      });
    }

    const changes = [];
    if (data.displayName !== undefined && data.displayName !== file.displayName) {
      const oldName = file.displayName;
      file.displayName = sanitizeFilename(data.displayName);
      changes.push(`Renamed from "${oldName}"`);
      await logActivity({
        organizationId: req.tenantId,
        actorId: req.user._id,
        action: 'FILE_RENAMED',
        targetType: 'file',
        targetId: file._id,
        targetName: file.displayName,
        details: `Renamed "${oldName}" to "${file.displayName}"`,
      });
    }

    if (data.folderId !== undefined) {
      if (data.folderId !== null) {
        const folder = await Folder.findOne({
          _id: data.folderId,
          organizationId: req.tenantId,
          isDeleted: false,
        });
        if (!folder) {
          return res.status(404).json({
            success: false,
            code: 'FOLDER_NOT_FOUND',
            message: 'Destination folder not found.',
          });
        }
      }
      file.folderId = data.folderId;
      changes.push('Moved folder');
      await logActivity({
        organizationId: req.tenantId,
        actorId: req.user._id,
        action: 'FILE_MOVED',
        targetType: 'file',
        targetId: file._id,
        targetName: file.displayName,
        details: `Moved "${file.displayName}"`,
      });
    }

    if (data.description !== undefined) file.description = data.description;
    if (data.tags !== undefined) file.tags = data.tags;
    if (data.isStarred !== undefined) {
      file.isStarred = data.isStarred;
    }

    file.lastModifiedBy = req.user._id;
    await file.save();

    const populated = await File.findById(file._id)
      .select('-storagePublicId -storageUrl -__v')
      .populate('uploadedBy', 'name email avatarColor role')
      .populate('lastModifiedBy', 'name email avatarColor role')
      .populate('folderId', 'name color')
      .lean();

    return res.json({
      success: true,
      message: changes.length ? 'File updated.' : 'Saved changes.',
      file: enrichFile(populated),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/files/:fileId/download
 */
async function downloadFile(req, res, next) {
  try {
    const file = await File.findOne({
      _id: req.params.fileId,
      organizationId: req.tenantId,
      isDeleted: false,
    });

    if (!file) {
      return res.status(404).json({
        success: false,
        code: 'FILE_NOT_FOUND',
        message: 'File not found.',
      });
    }

    const stream = await getFileStream(file);

    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', formatContentDisposition('attachment', file.displayName));
    res.setHeader('X-Content-Type-Options', 'nosniff');

    File.updateOne({ _id: file._id }, { $inc: { downloadCount: 1 } }).catch(() => {});
    logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'FILE_DOWNLOADED',
      targetType: 'file',
      targetId: file._id,
      targetName: file.displayName,
      details: `Downloaded v${file.currentVersion}`,
    });

    stream.on('error', (err) => {
      if (!res.headersSent) next(err);
      else res.end();
    });

    return stream.pipe(res);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/files/:fileId/preview
 */
async function previewFile(req, res, next) {
  try {
    const file = await File.findOne({
      _id: req.params.fileId,
      organizationId: req.tenantId,
      isDeleted: false,
    });

    if (!file) {
      return res.status(404).json({
        success: false,
        code: 'FILE_NOT_FOUND',
        message: 'File not found.',
      });
    }

    const meta = getFileTypeMeta(file.extension);
    if (!meta?.previewable) {
      return res.status(415).json({
        success: false,
        code: 'PREVIEW_UNSUPPORTED',
        message: `Inline preview is not supported for .${file.extension.toUpperCase()} files.`,
      });
    }

    const stream = await getFileStream(file);
    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', formatContentDisposition('inline', file.displayName));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=60');

    stream.on('error', (err) => {
      if (!res.headersSent) next(err);
      else res.end();
    });

    return stream.pipe(res);
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/files/:fileId (Soft delete -> Trash)
 */
async function trashFile(req, res, next) {
  try {
    const file = await File.findOne({
      _id: req.params.fileId,
      organizationId: req.tenantId,
      isDeleted: false,
    });

    if (!file) {
      return res.status(404).json({
        success: false,
        code: 'FILE_NOT_FOUND',
        message: 'File not found.',
      });
    }

    file.isDeleted = true;
    file.deletedAt = new Date();
    file.deletedBy = req.user._id;
    await file.save();

    // Automatically revoke active share links when trashed
    await ShareLink.updateMany(
      { organizationId: req.tenantId, fileId: file._id, isRevoked: false },
      { $set: { isRevoked: true } }
    );

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'FILE_TRASHED',
      targetType: 'file',
      targetId: file._id,
      targetName: file.displayName,
      details: `Moved "${file.displayName}" to Trash`,
    });

    return res.json({
      success: true,
      message: `"${file.displayName}" moved to Trash.`,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/files/:fileId/restore
 */
async function restoreFile(req, res, next) {
  try {
    const file = await File.findOne({
      _id: req.params.fileId,
      organizationId: req.tenantId,
      isDeleted: true,
    });

    if (!file) {
      return res.status(404).json({
        success: false,
        code: 'FILE_NOT_FOUND',
        message: 'File not found in Trash.',
      });
    }

    // Verify original folder still exists and isn't deleted
    if (file.folderId) {
      const folderExists = await Folder.exists({
        _id: file.folderId,
        organizationId: req.tenantId,
        isDeleted: false,
      });
      if (!folderExists) {
        file.folderId = null;
      }
    }

    file.isDeleted = false;
    file.deletedAt = null;
    file.deletedBy = null;
    await file.save();

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'FILE_RESTORED',
      targetType: 'file',
      targetId: file._id,
      targetName: file.displayName,
      details: `Restored "${file.displayName}" from Trash`,
    });

    return res.json({
      success: true,
      message: `"${file.displayName}" restored from Trash.`,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/files/:fileId/permanent
 * Permanently deletes a file + all its versions from storage and reclaims quota.
 */
async function permanentlyDeleteFile(req, res, next) {
  try {
    const file = await File.findOne({
      _id: req.params.fileId,
      organizationId: req.tenantId,
    });

    if (!file) {
      return res.status(404).json({
        success: false,
        code: 'FILE_NOT_FOUND',
        message: 'File not found.',
      });
    }

    const versions = await FileVersion.find({
      organizationId: req.tenantId,
      fileId: file._id,
    });

    // Deduplicate physical assets (a restored version shares the same asset as its source)
    const seenAssets = new Set();
    const assetsToDelete = [];
    for (const v of versions) {
      if (!seenAssets.has(v.storagePublicId)) {
        seenAssets.add(v.storagePublicId);
        assetsToDelete.push({
          storageProvider: v.storageProvider,
          storagePublicId: v.storagePublicId,
          resourceType: v.resourceType,
        });
      }
    }
    if (!seenAssets.has(file.storagePublicId)) {
      assetsToDelete.push({
        storageProvider: file.storageProvider,
        storagePublicId: file.storagePublicId,
        resourceType: file.resourceType,
      });
    }

    const bytesToReclaim =
      typeof file.totalVersionBytes === 'number' && file.totalVersionBytes > 0
        ? file.totalVersionBytes
        : versions.reduce((sum, v) => sum + (v.restoredFromVersion ? 0 : v.sizeBytes), 0) || file.sizeBytes;

    await Promise.all([
      ...assetsToDelete.map((asset) => deleteFromStorage(asset)),
      FileVersion.deleteMany({ organizationId: req.tenantId, fileId: file._id }),
      ShareLink.deleteMany({ organizationId: req.tenantId, fileId: file._id }),
      File.deleteOne({ _id: file._id, organizationId: req.tenantId }),
    ]);

    const updatedOrg = await releaseQuota(req.tenantId, bytesToReclaim);

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'FILE_DELETED_PERMANENT',
      targetType: 'file',
      targetId: file._id,
      targetName: file.displayName,
      details: `Permanently deleted "${file.displayName}" and reclaimed ${formatBytes(bytesToReclaim)}`,
    });

    return res.json({
      success: true,
      message: `Permanently deleted "${file.displayName}". Reclaimed ${formatBytes(bytesToReclaim)}.`,
      organization: serializeOrg(updatedOrg),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listFiles,
  uploadFile,
  getFileDetails,
  updateFile,
  downloadFile,
  previewFile,
  trashFile,
  restoreFile,
  permanentlyDeleteFile,
  enrichFile,
};
