const File = require('../models/File');
const ShareLink = require('../models/ShareLink');
const Organization = require('../models/Organization');
const { shareCreateSchema } = require('../utils/validators');
const { sha256, generateShareToken } = require('../utils/formatters');
const { getFileTypeMeta, formatContentDisposition } = require('../utils/fileTypes');
const { getFileStream } = require('../services/storageService');
const { logActivity } = require('../services/activityService');

/**
 * POST /api/shares/file/:fileId
 */
async function createShareLink(req, res, next) {
  try {
    if (!req.organization.allowExternalSharing) {
      return res.status(403).json({
        success: false,
        code: 'SHARING_DISABLED',
        message: 'External link sharing is disabled by your organization administrator.',
      });
    }

    const data = shareCreateSchema.parse(req.body);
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

    const rawToken = generateShareToken();
    const tokenHash = sha256(rawToken);
    const expiresAt = data.expiresInDays
      ? new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const share = await ShareLink.create({
      organizationId: req.tenantId,
      fileId: file._id,
      tokenHash,
      tokenPreview: `${rawToken.slice(0, 6)}...${rawToken.slice(-4)}`,
      label: data.label || file.displayName,
      permission: data.permission,
      expiresAt,
      maxDownloads: data.maxDownloads || null,
      createdBy: req.user._id,
    });

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'SHARE_CREATED',
      targetType: 'share',
      targetId: file._id,
      targetName: file.displayName,
      details: `Created ${data.permission} share link${expiresAt ? ` (expires in ${data.expiresInDays}d)` : ''}`,
    });

    return res.status(201).json({
      success: true,
      message: 'Share link created. Copy it now — the full token is only shown once.',
      token: rawToken,
      share: {
        ...share.toJSON(),
        file: {
          _id: file._id,
          displayName: file.displayName,
          extension: file.extension,
          sizeBytes: file.sizeBytes,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/shares
 * List all share links belonging to the authenticated organization.
 */
async function listShares(req, res, next) {
  try {
    const shares = await ShareLink.find({ organizationId: req.tenantId })
      .select('-tokenHash -__v')
      .populate('fileId', 'displayName extension sizeBytes currentVersion isDeleted')
      .populate('createdBy', 'name email avatarColor')
      .sort({ createdAt: -1 })
      .lean();

    const now = Date.now();
    const enriched = shares.map((s) => {
      const isExpired = Boolean(s.expiresAt && new Date(s.expiresAt).getTime() < now);
      const isLimitReached = Boolean(s.maxDownloads && s.downloadCount >= s.maxDownloads);
      return {
        ...s,
        isExpired,
        isLimitReached,
        isActive: !s.isRevoked && !isExpired && !isLimitReached && s.fileId && !s.fileId.isDeleted,
      };
    });

    return res.json({ success: true, shares: enriched });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/shares/:shareId (revoke)
 */
async function revokeShare(req, res, next) {
  try {
    const share = await ShareLink.findOne({
      _id: req.params.shareId,
      organizationId: req.tenantId,
    }).populate('fileId', 'displayName');

    if (!share) {
      return res.status(404).json({
        success: false,
        code: 'SHARE_NOT_FOUND',
        message: 'Share link not found.',
      });
    }

    share.isRevoked = true;
    await share.save();

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'SHARE_REVOKED',
      targetType: 'share',
      targetId: share.fileId?._id || share._id,
      targetName: share.fileId?.displayName || share.label,
      details: 'Revoked external share link',
    });

    return res.json({
      success: true,
      message: 'Share link revoked.',
    });
  } catch (err) {
    return next(err);
  }
}

async function resolveValidShare(rawToken) {
  const tokenHash = sha256(String(rawToken || ''));
  const share = await ShareLink.findOne({ tokenHash, isRevoked: false });
  if (!share) {
    return { error: { status: 404, code: 'SHARE_INVALID', message: 'This share link is invalid or has been revoked.' } };
  }

  if (share.expiresAt && share.expiresAt.getTime() < Date.now()) {
    return { error: { status: 410, code: 'SHARE_EXPIRED', message: 'This share link has expired.' } };
  }

  if (share.maxDownloads && share.downloadCount >= share.maxDownloads) {
    return { error: { status: 410, code: 'SHARE_LIMIT_REACHED', message: 'This share link has reached its download limit.' } };
  }

  const [file, organization] = await Promise.all([
    File.findOne({ _id: share.fileId, organizationId: share.organizationId, isDeleted: false }),
    Organization.findOne({ _id: share.organizationId, isActive: true }).select('name accentColor category allowExternalSharing'),
  ]);

  if (!file || !organization || !organization.allowExternalSharing) {
    return { error: { status: 404, code: 'SHARE_UNAVAILABLE', message: 'The shared file is no longer available.' } };
  }

  return { share, file, organization };
}

/**
 * GET /api/shares/public/:token
 */
async function getPublicShare(req, res, next) {
  try {
    const result = await resolveValidShare(req.params.token);
    if (result.error) {
      return res.status(result.error.status).json({
        success: false,
        code: result.error.code,
        message: result.error.message,
      });
    }

    const { share, file, organization } = result;
    const meta = getFileTypeMeta(file.extension);

    return res.json({
      success: true,
      share: {
        label: share.label,
        permission: share.permission,
        expiresAt: share.expiresAt,
        maxDownloads: share.maxDownloads,
        downloadCount: share.downloadCount,
        createdAt: share.createdAt,
      },
      file: {
        displayName: file.displayName,
        extension: file.extension,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes,
        currentVersion: file.currentVersion,
        previewable: Boolean(meta?.previewable),
        previewMode: meta?.previewMode || 'none',
        updatedAt: file.updatedAt,
      },
      organization: {
        name: organization.name,
        accentColor: organization.accentColor,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/shares/public/:token/download
 */
async function downloadPublicShare(req, res, next) {
  try {
    const result = await resolveValidShare(req.params.token);
    if (result.error) {
      return res.status(result.error.status).json({
        success: false,
        code: result.error.code,
        message: result.error.message,
      });
    }

    const { share, file } = result;
    if (share.permission !== 'download') {
      return res.status(403).json({
        success: false,
        code: 'VIEW_ONLY_LINK',
        message: 'This share link only allows viewing, not downloading.',
      });
    }

    const stream = await getFileStream(file);
    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', formatContentDisposition('attachment', file.displayName));
    res.setHeader('X-Content-Type-Options', 'nosniff');

    ShareLink.updateOne({ _id: share._id }, { $inc: { downloadCount: 1 } }).catch(() => {});
    File.updateOne({ _id: file._id }, { $inc: { downloadCount: 1 } }).catch(() => {});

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
 * GET /api/shares/public/:token/preview
 */
async function previewPublicShare(req, res, next) {
  try {
    const result = await resolveValidShare(req.params.token);
    if (result.error) {
      return res.status(result.error.status).json({
        success: false,
        code: result.error.code,
        message: result.error.message,
      });
    }

    const { file } = result;
    const meta = getFileTypeMeta(file.extension);
    if (!meta?.previewable) {
      return res.status(415).json({
        success: false,
        code: 'PREVIEW_UNSUPPORTED',
        message: 'Preview is not available for this file type.',
      });
    }

    const stream = await getFileStream(file);
    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', formatContentDisposition('inline', file.displayName));
    res.setHeader('X-Content-Type-Options', 'nosniff');

    stream.on('error', (err) => {
      if (!res.headersSent) next(err);
      else res.end();
    });

    return stream.pipe(res);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createShareLink,
  listShares,
  revokeShare,
  getPublicShare,
  downloadPublicShare,
  previewPublicShare,
};
