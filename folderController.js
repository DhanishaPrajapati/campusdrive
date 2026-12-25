const mongoose = require('mongoose');
const Folder = require('../models/Folder');
const File = require('../models/File');
const { folderCreateSchema, folderUpdateSchema } = require('../utils/validators');
const { logActivity } = require('../services/activityService');
const { escapeRegex } = require('../utils/formatters');

async function buildBreadcrumbs(organizationId, folderId) {
  const trail = [];
  let currentId = folderId;
  const visited = new Set();

  while (currentId && !visited.has(String(currentId))) {
    visited.add(String(currentId));
    const folder = await Folder.findOne({
      _id: currentId,
      organizationId,
      isDeleted: false,
    })
      .select('name parentId color')
      .lean();
    if (!folder) break;
    trail.unshift({ _id: folder._id, name: folder.name, color: folder.color });
    currentId = folder.parentId;
  }

  return trail;
}

/**
 * GET /api/folders?parentId=...&all=true
 */
async function listFolders(req, res, next) {
  try {
    const { parentId, all, search } = req.query;

    const filter = {
      organizationId: req.tenantId,
      isDeleted: false,
    };

    if (all === 'true') {
      const folders = await Folder.find(filter)
        .select('name parentId color description createdAt')
        .sort({ name: 1 })
        .lean();
      return res.json({ success: true, folders });
    }

    if (search && String(search).trim()) {
      filter.name = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
    } else if (parentId && mongoose.isValidObjectId(parentId)) {
      filter.parentId = parentId;
    } else {
      filter.parentId = null;
    }

    const folders = await Folder.find(filter)
      .populate('createdBy', 'name email avatarColor')
      .sort({ name: 1 })
      .lean();

    const folderIds = folders.map((f) => f._id);

    const [fileCounts, subCounts] = await Promise.all([
      File.aggregate([
        {
          $match: {
            organizationId: req.tenantId,
            folderId: { $in: folderIds },
            isDeleted: false,
          },
        },
        {
          $group: {
            _id: '$folderId',
            count: { $sum: 1 },
            sizeBytes: { $sum: '$sizeBytes' },
          },
        },
      ]),
      Folder.aggregate([
        {
          $match: {
            organizationId: req.tenantId,
            parentId: { $in: folderIds },
            isDeleted: false,
          },
        },
        { $group: { _id: '$parentId', count: { $sum: 1 } } },
      ]),
    ]);

    const fileMap = new Map(fileCounts.map((c) => [String(c._id), c]));
    const subMap = new Map(subCounts.map((c) => [String(c._id), c.count]));

    const enriched = folders.map((f) => ({
      ...f,
      fileCount: fileMap.get(String(f._id))?.count || 0,
      totalSizeBytes: fileMap.get(String(f._id))?.sizeBytes || 0,
      subfolderCount: subMap.get(String(f._id)) || 0,
    }));

    const breadcrumbs =
      parentId && mongoose.isValidObjectId(parentId)
        ? await buildBreadcrumbs(req.tenantId, parentId)
        : [];

    return res.json({
      success: true,
      folders: enriched,
      breadcrumbs,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/folders
 */
async function createFolder(req, res, next) {
  try {
    const data = folderCreateSchema.parse(req.body);
    const parentId = data.parentId || null;

    if (parentId) {
      const parent = await Folder.findOne({
        _id: parentId,
        organizationId: req.tenantId,
        isDeleted: false,
      });
      if (!parent) {
        return res.status(404).json({
          success: false,
          code: 'PARENT_FOLDER_NOT_FOUND',
          message: 'Parent folder not found in your organization.',
        });
      }
    }

    const duplicate = await Folder.findOne({
      organizationId: req.tenantId,
      parentId,
      name: { $regex: `^${escapeRegex(data.name)}$`, $options: 'i' },
      isDeleted: false,
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        code: 'FOLDER_EXISTS',
        message: 'A folder with this name already exists here.',
      });
    }

    const folder = await Folder.create({
      organizationId: req.tenantId,
      name: data.name,
      parentId,
      color: data.color || '#3b82f6',
      description: data.description || '',
      createdBy: req.user._id,
    });

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'FOLDER_CREATED',
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      details: `Created folder "${folder.name}"`,
    });

    const populated = await Folder.findById(folder._id)
      .populate('createdBy', 'name email avatarColor')
      .lean();

    return res.status(201).json({
      success: true,
      message: 'Folder created.',
      folder: { ...populated, fileCount: 0, totalSizeBytes: 0, subfolderCount: 0 },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/folders/:folderId
 */
async function updateFolder(req, res, next) {
  try {
    const data = folderUpdateSchema.parse(req.body);
    const folder = await Folder.findOne({
      _id: req.params.folderId,
      organizationId: req.tenantId,
      isDeleted: false,
    });

    if (!folder) {
      return res.status(404).json({
        success: false,
        code: 'FOLDER_NOT_FOUND',
        message: 'Folder not found.',
      });
    }

    const oldName = folder.name;
    if (data.name !== undefined) folder.name = data.name;
    if (data.color !== undefined) folder.color = data.color;
    if (data.description !== undefined) folder.description = data.description;
    await folder.save();

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'FOLDER_RENAMED',
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      details:
        oldName !== folder.name
          ? `Renamed folder "${oldName}" to "${folder.name}"`
          : `Updated folder "${folder.name}"`,
    });

    return res.json({
      success: true,
      message: 'Folder updated.',
      folder: folder.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/folders/:folderId
 * Recursively marks subfolders deleted and moves contained files to Trash
 * (keeping files recoverable and preserving accurate quota accounting).
 */
async function deleteFolder(req, res, next) {
  try {
    const folder = await Folder.findOne({
      _id: req.params.folderId,
      organizationId: req.tenantId,
      isDeleted: false,
    });

    if (!folder) {
      return res.status(404).json({
        success: false,
        code: 'FOLDER_NOT_FOUND',
        message: 'Folder not found.',
      });
    }

    // BFS to collect all descendant folder IDs inside this organization
    const toDeleteIds = [folder._id];
    const queue = [folder._id];

    while (queue.length > 0) {
      const batch = queue.splice(0, 20);
      const children = await Folder.find({
        organizationId: req.tenantId,
        parentId: { $in: batch },
        isDeleted: false,
      })
        .select('_id')
        .lean();

      for (const child of children) {
        toDeleteIds.push(child._id);
        queue.push(child._id);
      }
    }

    await Promise.all([
      Folder.updateMany(
        { organizationId: req.tenantId, _id: { $in: toDeleteIds } },
        { $set: { isDeleted: true } }
      ),
      File.updateMany(
        { organizationId: req.tenantId, folderId: { $in: toDeleteIds }, isDeleted: false },
        {
          $set: {
            isDeleted: true,
            deletedAt: new Date(),
            deletedBy: req.user._id,
            folderId: null,
          },
        }
      ),
    ]);

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'FOLDER_DELETED',
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      details: `Removed folder "${folder.name}" (${toDeleteIds.length} folder(s)) and moved files to Trash`,
    });

    return res.json({
      success: true,
      message: 'Folder deleted and contained files moved to Trash.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listFolders,
  createFolder,
  updateFolder,
  deleteFolder,
  buildBreadcrumbs,
};
