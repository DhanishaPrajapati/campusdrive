const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { env } = require('../config/env');
const {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} = require('../utils/validators');
const { slugify, pickAvatarColor } = require('../utils/formatters');
const { logActivity } = require('../services/activityService');

function signToken(userId) {
  return jwt.sign({ userId: String(userId) }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function serializeOrg(org) {
  return {
    id: org._id,
    _id: org._id,
    name: org.name,
    slug: org.slug,
    category: org.category,
    description: org.description,
    accentColor: org.accentColor,
    storageQuotaBytes: org.storageQuotaBytes,
    storageUsedBytes: org.storageUsedBytes,
    storageAvailableBytes: Math.max(0, org.storageQuotaBytes - org.storageUsedBytes),
    storageUsagePercent: org.storageQuotaBytes
      ? Math.min(100, Math.round((org.storageUsedBytes / org.storageQuotaBytes) * 1000) / 10)
      : 0,
    maxFileSizeBytes: org.maxFileSizeBytes,
    allowExternalSharing: org.allowExternalSharing,
    isPreset: org.isPreset,
    createdAt: org.createdAt,
  };
}

/**
 * GET /api/auth/organizations
 * Public list of active organizations so users can choose one on registration.
 * Exposes ONLY non-sensitive metadata (no storage usage, member emails, or secrets).
 */
async function listPublicOrganizations(req, res, next) {
  try {
    const organizations = await Organization.find({ isActive: true })
      .select('name slug category description accentColor')
      .sort({ isPreset: -1, name: 1 })
      .lean();

    return res.json({
      success: true,
      organizations,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const data = registerSchema.parse(req.body);

    const existing = await User.findOne({ email: data.email });
    if (existing) {
      return res.status(409).json({
        success: false,
        code: 'EMAIL_EXISTS',
        message: 'An account with this email already exists.',
      });
    }

    let organization;
    let role = 'member';

    if (data.newOrganizationName) {
      const baseSlug = slugify(data.newOrganizationName);
      if (!baseSlug) {
        return res.status(400).json({
          success: false,
          code: 'INVALID_ORG_NAME',
          message: 'Organization name must contain letters or numbers.',
        });
      }

      let slug = baseSlug;
      let suffix = 1;
      while (await Organization.exists({ slug })) {
        suffix += 1;
        slug = `${baseSlug}-${suffix}`;
      }

      organization = await Organization.create({
        name: data.newOrganizationName,
        slug,
        category: data.newOrganizationCategory || 'club',
        description: `${data.newOrganizationName} workspace on CampusDrive.`,
        accentColor: pickAvatarColor(data.newOrganizationName),
        storageQuotaBytes: env.defaultOrgQuotaBytes,
        storageUsedBytes: 0,
        maxFileSizeBytes: env.maxFileSizeBytes,
      });

      // Founder of a newly created organization becomes its admin
      role = 'admin';
    } else {
      organization = await Organization.findOne({
        _id: data.organizationId,
        isActive: true,
      });
      if (!organization) {
        return res.status(404).json({
          success: false,
          code: 'ORG_NOT_FOUND',
          message: 'Selected organization does not exist.',
        });
      }

      // First user ever to join an empty preset org becomes its admin
      const memberCount = await User.countDocuments({ organizationId: organization._id });
      if (memberCount === 0) {
        role = 'admin';
      }
    }

    const passwordHash = await User.hashPassword(data.password);
    const user = await User.create({
      organizationId: organization._id,
      name: data.name,
      email: data.email,
      passwordHash,
      role,
      designation: data.designation || (role === 'admin' ? 'Workspace Admin' : 'Member'),
      rollNumber: data.rollNumber || '',
      avatarColor: pickAvatarColor(data.email),
      lastLoginAt: new Date(),
    });

    await logActivity({
      organizationId: organization._id,
      actorId: user._id,
      action: 'USER_REGISTERED',
      targetType: 'user',
      targetId: user._id,
      targetName: user.name,
      details: `${user.name} joined ${organization.name} as ${role}`,
    });

    const token = signToken(user._id);

    return res.status(201).json({
      success: true,
      message: `Welcome to ${organization.name}!`,
      token,
      user: user.toJSON(),
      organization: serializeOrg(organization),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const data = loginSchema.parse(req.body);

    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await user.comparePassword(data.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      });
    }

    const organization = await Organization.findById(user.organizationId);
    if (!organization || !organization.isActive) {
      return res.status(403).json({
        success: false,
        code: 'ORG_INACTIVE',
        message: 'Your organization is currently disabled.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    await logActivity({
      organizationId: organization._id,
      actorId: user._id,
      action: 'USER_LOGIN',
      targetType: 'user',
      targetId: user._id,
      targetName: user.name,
      details: `${user.name} signed in`,
    });

    const token = signToken(user._id);

    return res.json({
      success: true,
      message: 'Signed in successfully.',
      token,
      user: user.toJSON(),
      organization: serializeOrg(organization),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me
 */
async function getMe(req, res, next) {
  try {
    return res.json({
      success: true,
      user: req.user.toJSON(),
      organization: serializeOrg(req.organization),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/auth/profile
 */
async function updateProfile(req, res, next) {
  try {
    const data = updateProfileSchema.parse(req.body);
    const updates = {};
    if (data.name !== undefined) updates.name = data.name;
    if (data.designation !== undefined) updates.designation = data.designation;
    if (data.rollNumber !== undefined) updates.rollNumber = data.rollNumber;
    if (data.bio !== undefined) updates.bio = data.bio;

    const user = await User.findOneAndUpdate(
      { _id: req.user._id, organizationId: req.tenantId },
      { $set: updates },
      { new: true, runValidators: true }
    );

    return res.json({
      success: true,
      message: 'Profile updated.',
      user: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/change-password
 */
async function changePassword(req, res, next) {
  try {
    const data = changePasswordSchema.parse(req.body);
    const user = await User.findOne({ _id: req.user._id, organizationId: req.tenantId }).select('+passwordHash');

    const matches = await user.comparePassword(data.currentPassword);
    if (!matches) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'Current password is incorrect.',
      });
    }

    user.passwordHash = await User.hashPassword(data.newPassword);
    await user.save();

    return res.json({
      success: true,
      message: 'Password changed successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listPublicOrganizations,
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  serializeOrg,
};
