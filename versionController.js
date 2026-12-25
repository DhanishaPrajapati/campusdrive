const File = require('../models/File');
const FileVersion = require('../models/FileVersion');
const {
  getFileExtension,
  sanitizeFilename,
  getFileTypeMeta,
  getCanonicalMime,
  formatContentDisposition,
} = require('../utils/fileTypes');
const { sha256, formatBytes } = require('../utils/formatters');
const { uploadBuffer, getFileStream, deleteFromStorage } = require('../services/storageService');
const { reserveQuota, releaseQuota } = require('../services/quotaService');
const { logActivity } = require('../services/activityService');
const { serializeOrg } = require('./authController');
const { enrichFile } = require('./fileController');

/**
 * GET /api/files/:fileId/versions
 */
async function listVersions(req, res, next) {
  try {
    const file = await File.findOne({
      _id: req.params.fileId,
      organizationId: req.tenantId,
    })
      .select('displayName extension currentVersion versionCount totalVersionBytes sizeBytes')
      .lean();

    if (!file) {
      return res.status(404).json({
        success: false,
        code: 'FILE_NOT_FOUND',
        message: 'File not found in your organization.',
      });
    }

    const versions = await FileVersion.find({
      organizationId: req.tenantId,
      fileId: file._id,
    })
      .select('-storagePublicId -storageUrl -__v')
      .populate('uploadedBy', 'name email avatarColor role')
      .sort({ versionNumber: -1 })
      .lean();

    const enriched = versions.map((v) => ({
      ...v,
      isCurrent: v.versionNumber === file.currentVersion,
      previewable: Boolean(getFileTypeMeta(v.extension)?.previewable),
    }));

    return res.json({
      success: true,
      file,
      versions: enriched,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/files/:fileId/versions
 * Upload a new version of an existing file.
 */
async function uploadNewVersion(req, res, next) {
  let reservedBytes = 0;
  let uploadedAsset = null;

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
        message: 'File not found in your organization.',
      });
    }

    const rawFile = req.file;
    const originalName = sanitizeFilename(rawFile.originalname);
    const extension = getFileExtension(originalName);
    const typeMeta = getFileTypeMeta(extension);
    const canonicalMime = getCanonicalMime(extension, rawFile.mimetype);

    // Reserve quota atomically for the new version bytes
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

    uploadedAsset = await uploadBuffer({
      buffer: rawFile.buffer,
      organizationId: req.tenantId,
      extension,
      resourceType: typeMeta.resourceType,
      originalName,
    });

    const latestVersionDoc = await FileVersion.findOne({
      organizationId: req.tenantId,
      fileId: file._id,
    })
      .sort({ versionNumber: -1 })
      .select('versionNumber')
      .lean();

    const nextVersionNumber = (latestVersionDoc?.versionNumber || file.currentVersion || 0) + 1;
    const changeNote = String(req.body.changeNote || `Uploaded version ${nextVersionNumber}`)
      .trim()
      .slice(0, 300);

    const version = await FileVersion.create({
      organizationId: req.tenantId,
      fileId: file._id,
      versionNumber: nextVersionNumber,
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

    file.currentVersion = nextVersionNumber;
    file.versionCount = nextVersionNumber;
    file.originalName = originalName;
    file.extension = extension;
    file.mimeType = canonicalMime;
    file.category = typeMeta.category;
    file.sizeBytes = rawFile.size;
    file.totalVersionBytes = (file.totalVersionBytes || 0) + rawFile.size;
    file.storageProvider = uploadedAsset.storageProvider;
    file.storagePublicId = uploadedAsset.storagePublicId;
    file.storageUrl = uploadedAsset.storageUrl;
    file.resourceType = uploadedAsset.resourceType;
    file.lastModifiedBy = req.user._id;
    await file.save();

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'VERSION_UPLOADED',
      targetType: 'version',
      targetId: file._id,
      targetName: file.displayName,
      details: `Uploaded v${nextVersionNumber} (${formatBytes(rawFile.size)}) — ${changeNote}`,
      metadata: { versionNumber: nextVersionNumber, sizeBytes: rawFile.size },
    });

    const [populatedFile, populatedVersion] = await Promise.all([
      File.findById(file._id)
        .select('-storagePublicId -storageUrl -__v')
        .populate('uploadedBy', 'name email avatarColor role')
        .populate('lastModifiedBy', 'name email avatarColor role')
        .populate('folderId', 'name color')
        .lean(),
      FileVersion.findById(version._id)
        .select('-storagePublicId -storageUrl -__v')
        .populate('uploadedBy', 'name email avatarColor role')
        .lean(),
    ]);

    return res.status(201).json({
      success: true,
      message: `Version v${nextVersionNumber} uploaded successfully.`,
      file: enrichFile(populatedFile),
      version: { ...populatedVersion, isCurrent: true },
      organization: serializeOrg(reservedOrg),
    });
  } catch (err) {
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
 * GET /api/files/:fileId/versions/:versionId/download
 */
async function downloadVersion(req, res, next) {
  try {
    const version = await FileVersion.findOne({
      _id: req.params.versionId,
      fileId: req.params.fileId,
      organizationId: req.tenantId,
    });

    if (!version) {
      return res.status(404).json({
        success: false,
        code: 'VERSION_NOT_FOUND',
        message: 'File version not found in your organization.',
      });
    }

    const file = await File.findOne({
      _id: req.params.fileId,
      organizationId: req.tenantId,
    }).select('displayName');

    const baseName = file?.displayName || version.originalName;
    const ext = version.extension ? `.${version.extension}` : '';
    const dotIdx = baseName.lastIndexOf('.');
    const downloadName =
      dotIdx > 0
        ? `${baseName.slice(0, dotIdx)}_v${version.versionNumber}${baseName.slice(dotIdx)}`
        : `${baseName}_v${version.versionNumber}${ext}`;

    const stream = await getFileStream(version);
    res.setHeader('Content-Type', version.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', formatContentDisposition('attachment', downloadName));
    res.setHeader('X-Content-Type-Options', 'nosniff');

    logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'VERSION_DOWNLOADED',
      targetType: 'version',
      targetId: version.fileId,
      targetName: baseName,
      details: `Downloaded version v${version.versionNumber}`,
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
 * POST /api/files/:fileId/versions/:versionId/restore
 * Restores an older version non-destructively by creating a new head version
 * pointing to the older version's immutable asset (uses zero extra quota!).
 */
async function restoreVersion(req, res, next) {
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

    const targetVersion = await FileVersion.findOne({
      _id: req.params.versionId,
      fileId: file._id,
      organizationId: req.tenantId,
    });

    if (!targetVersion) {
      return res.status(404).json({
        success: false,
        code: 'VERSION_NOT_FOUND',
        message: 'Target version not found.',
      });
    }

    if (targetVersion.versionNumber === file.currentVersion) {
      return res.status(400).json({
        success: false,
        code: 'ALREADY_CURRENT',
        message: `v${targetVersion.versionNumber} is already the active version.`,
      });
    }

    const latestVersionDoc = await FileVersion.findOne({
      organizationId: req.tenantId,
      fileId: file._id,
    })
      .sort({ versionNumber: -1 })
      .select('versionNumber')
      .lean();

    const nextVersionNumber = (latestVersionDoc?.versionNumber || file.currentVersion) + 1;
    const typeMeta = getFileTypeMeta(targetVersion.extension);

    const newVersion = await FileVersion.create({
      organizationId: req.tenantId,
      fileId: file._id,
      versionNumber: nextVersionNumber,
      originalName: targetVersion.originalName,
      extension: targetVersion.extension,
      mimeType: targetVersion.mimeType,
      sizeBytes: targetVersion.sizeBytes,
      storageProvider: targetVersion.storageProvider,
      storagePublicId: targetVersion.storagePublicId,
      storageUrl: targetVersion.storageUrl,
      resourceType: targetVersion.resourceType,
      checksum: targetVersion.checksum,
      changeNote: `Restored from v${targetVersion.versionNumber}`,
      restoredFromVersion: targetVersion.versionNumber,
      uploadedBy: req.user._id,
    });

    file.currentVersion = nextVersionNumber;
    file.versionCount = nextVersionNumber;
    file.originalName = targetVersion.originalName;
    file.extension = targetVersion.extension;
    file.mimeType = targetVersion.mimeType;
    file.category = typeMeta?.category || file.category;
    file.sizeBytes = targetVersion.sizeBytes;
    file.storageProvider = targetVersion.storageProvider;
    file.storagePublicId = targetVersion.storagePublicId;
    file.storageUrl = targetVersion.storageUrl;
    file.resourceType = targetVersion.resourceType;
    file.lastModifiedBy = req.user._id;
    await file.save();

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'VERSION_RESTORED',
      targetType: 'version',
      targetId: file._id,
      targetName: file.displayName,
      details: `Restored v${targetVersion.versionNumber} as v${nextVersionNumber}`,
    });

    const populatedFile = await File.findById(file._id)
      .select('-storagePublicId -storageUrl -__v')
      .populate('uploadedBy', 'name email avatarColor role')
      .populate('lastModifiedBy', 'name email avatarColor role')
      .populate('folderId', 'name color')
      .lean();

    return res.json({
      success: true,
      message: `Restored v${targetVersion.versionNumber} as new current version v${nextVersionNumber}.`,
      file: enrichFile(populatedFile),
      version: { ...newVersion.toJSON(), isCurrent: true },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listVersions,
  uploadNewVersion,
  downloadVersion,
  restoreVersion,
};
