const User = require('../models/User');
const Organization = require('../models/Organization');
const File = require('../models/File');
const Folder = require('../models/Folder');
const { orgUpdateSchema, roleUpdateSchema } = require('../utils/validators');
const { serializeOrg } = require('./authController');
const { logActivity } = require('../services/activityService');
const { MB } = require('../config/env');

/**
 * GET /api/org
 */
async function getOrganization(req, res, next) {
  try {
    const [memberCount, fileCount, folderCount] = await Promise.all([
      User.countDocuments({ organizationId: req.tenantId, isActive: true }),
      File.countDocuments({ organizationId: req.tenantId, isDeleted: false }),
      Folder.countDocuments({ organizationId: req.tenantId, isDeleted: false }),
    ]);

    return res.json({
      success: true,
      organization: {
        ...serializeOrg(req.organization),
        stats: { memberCount, fileCount, folderCount },
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/org (admin only)
 */
async function updateOrganization(req, res, next) {
  try {
    const data = orgUpdateSchema.parse(req.body);
    const updates = {};

    if (data.name !== undefined) updates.name = data.name;
    if (data.description !== undefined) updates.description = data.description;
    if (data.allowExternalSharing !== undefined) updates.allowExternalSharing = data.allowExternalSharing;
    if (data.accentColor !== undefined) updates.accentColor = data.accentColor;

    if (data.storageQuotaMB !== undefined) {
      const nextBytes = data.storageQuotaMB * MB;
      if (nextBytes < req.organization.storageUsedBytes) {
        return res.status(400).json({
          success: false,
          code: 'QUOTA_BELOW_USAGE',
          message: 'New storage quota cannot be smaller than the organization’s currently used storage.',
        });
      }
      updates.storageQuotaBytes = nextBytes;
    }

    if (data.maxFileSizeMB !== undefined) {
      updates.maxFileSizeBytes = data.maxFileSizeMB * MB;
    }

    const updated = await Organization.findByIdAndUpdate(
      req.tenantId,
      { $set: updates },
      { new: true, runValidators: true }
    );

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'ORG_SETTINGS_UPDATED',
      targetType: 'organization',
      targetId: req.tenantId,
      targetName: updated.name,
      details: `Updated workspace settings (${Object.keys(updates).join(', ')})`,
    });

    return res.json({
      success: true,
      message: 'Organization settings updated.',
      organization: serializeOrg(updated),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/org/members
 */
async function listMembers(req, res, next) {
  try {
    const members = await User.find({ organizationId: req.tenantId, isActive: true })
      .sort({ role: 1, name: 1 })
      .lean();

    const fileStats = await File.aggregate([
      { $match: { organizationId: req.tenantId, isDeleted: false } },
      {
        $group: {
          _id: '$uploadedBy',
          fileCount: { $sum: 1 },
          totalBytes: { $sum: '$sizeBytes' },
        },
      },
    ]);

    const statMap = new Map(fileStats.map((s) => [String(s._id), s]));

    const enriched = members.map((m) => {
      const s = statMap.get(String(m._id)) || { fileCount: 0, totalBytes: 0 };
      const { passwordHash, __v, ...safe } = m;
      return {
        ...safe,
        fileCount: s.fileCount,
        totalBytesUploaded: s.totalBytes,
      };
    });

    return res.json({
      success: true,
      members: enriched,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/org/members/:memberId/role (admin only)
 */
async function updateMemberRole(req, res, next) {
  try {
    const { role } = roleUpdateSchema.parse(req.body);
    const { memberId } = req.params;

    const target = await User.findOne({
      _id: memberId,
      organizationId: req.tenantId,
      isActive: true,
    });

    if (!target) {
      return res.status(404).json({
        success: false,
        code: 'MEMBER_NOT_FOUND',
        message: 'Member not found in your organization.',
      });
    }

    if (String(target._id) === String(req.user._id) && role !== 'admin') {
      const adminCount = await User.countDocuments({
        organizationId: req.tenantId,
        role: 'admin',
        isActive: true,
      });
      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          code: 'LAST_ADMIN',
          message: 'Cannot remove admin role from the last administrator.',
        });
      }
    }

    const previousRole = target.role;
    target.role = role;
    await target.save();

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'USER_ROLE_UPDATED',
      targetType: 'user',
      targetId: target._id,
      targetName: target.name,
      details: `Changed role from ${previousRole} to ${role}`,
    });

    return res.json({
      success: true,
      message: `${target.name}'s role updated to ${role}.`,
      member: target.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/org/members/:memberId (admin only — soft deactivate)
 */
async function removeMember(req, res, next) {
  try {
    const { memberId } = req.params;

    if (String(memberId) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        code: 'CANNOT_REMOVE_SELF',
        message: 'You cannot remove your own account.',
      });
    }

    const target = await User.findOne({
      _id: memberId,
      organizationId: req.tenantId,
      isActive: true,
    });

    if (!target) {
      return res.status(404).json({
        success: false,
        code: 'MEMBER_NOT_FOUND',
        message: 'Member not found in your organization.',
      });
    }

    target.isActive = false;
    await target.save();

    await logActivity({
      organizationId: req.tenantId,
      actorId: req.user._id,
      action: 'USER_REMOVED',
      targetType: 'user',
      targetId: target._id,
      targetName: target.name,
      details: `Deactivated member ${target.email}`,
    });

    return res.json({
      success: true,
      message: `${target.name} has been removed from the organization.`,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getOrganization,
  updateOrganization,
  listMembers,
  updateMemberRole,
  removeMember,
};
