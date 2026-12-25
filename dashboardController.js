const File = require('../models/File');
const FileVersion = require('../models/FileVersion');
const Folder = require('../models/Folder');
const ShareLink = require('../models/ShareLink');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const { serializeOrg } = require('./authController');
const { enrichFile } = require('./fileController');

/**
 * GET /api/dashboard
 */
async function getDashboard(req, res, next) {
  try {
    const orgId = req.tenantId;
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
    fourteenDaysAgo.setHours(0, 0, 0, 0);

    const [
      totalFiles,
      totalFolders,
      totalMembers,
      activeShares,
      trashCount,
      versionCount,
      categoryBreakdown,
      recentFiles,
      recentActivity,
      dailyUploadsRaw,
    ] = await Promise.all([
      File.countDocuments({ organizationId: orgId, isDeleted: false }),
      Folder.countDocuments({ organizationId: orgId, isDeleted: false }),
      User.countDocuments({ organizationId: orgId, isActive: true }),
      ShareLink.countDocuments({ organizationId: orgId, isRevoked: false }),
      File.countDocuments({ organizationId: orgId, isDeleted: true }),
      FileVersion.countDocuments({ organizationId: orgId }),
      File.aggregate([
        { $match: { organizationId: orgId, isDeleted: false } },
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
            sizeBytes: { $sum: '$totalVersionBytes' },
          },
        },
        { $sort: { sizeBytes: -1 } },
      ]),
      File.find({ organizationId: orgId, isDeleted: false })
        .select('-storagePublicId -storageUrl -__v')
        .populate('uploadedBy', 'name email avatarColor')
        .populate('folderId', 'name color')
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean(),
      ActivityLog.find({ organizationId: orgId })
        .populate('actorId', 'name email avatarColor role')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      FileVersion.aggregate([
        {
          $match: {
            organizationId: orgId,
            createdAt: { $gte: fourteenDaysAgo },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            uploads: { $sum: 1 },
            sizeBytes: { $sum: '$sizeBytes' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    // Build continuous 14-day series
    const rawMap = new Map(dailyUploadsRaw.map((d) => [d._id, d]));
    const uploadTrend = [];
    for (let i = 0; i < 14; i += 1) {
      const date = new Date(fourteenDaysAgo);
      date.setDate(fourteenDaysAgo.getDate() + i);
      const key = date.toISOString().slice(0, 10);
      const entry = rawMap.get(key);
      uploadTrend.push({
        date: key,
        label: date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        uploads: entry?.uploads || 0,
        sizeMB: entry ? Math.round((entry.sizeBytes / (1024 * 1024)) * 100) / 100 : 0,
      });
    }

    const totalDownloadsAgg = await File.aggregate([
      { $match: { organizationId: orgId } },
      { $group: { _id: null, total: { $sum: '$downloadCount' } } },
    ]);

    return res.json({
      success: true,
      organization: serializeOrg(req.organization),
      kpis: {
        totalFiles,
        totalFolders,
        totalMembers,
        activeShares,
        trashCount,
        totalVersions: versionCount,
        totalDownloads: totalDownloadsAgg[0]?.total || 0,
      },
      categoryBreakdown: categoryBreakdown.map((c) => ({
        category: c._id,
        count: c.count,
        sizeBytes: c.sizeBytes,
        sizeMB: Math.round((c.sizeBytes / (1024 * 1024)) * 100) / 100,
      })),
      uploadTrend,
      recentFiles: recentFiles.map(enrichFile),
      recentActivity,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/dashboard/activity
 */
async function listActivity(req, res, next) {
  try {
    const { action, page = '1', limit = '30' } = req.query;
    const filter = { organizationId: req.tenantId };
    if (action && action !== 'all') {
      filter.action = String(action);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));

    const [logs, total] = await Promise.all([
      ActivityLog.find(filter)
        .populate('actorId', 'name email avatarColor role')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      ActivityLog.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      logs,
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

module.exports = { getDashboard, listActivity };
