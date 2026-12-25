const Organization = require('../models/Organization');

/**
 * Atomically reserves `bytes` against an organization's storage quota.
 * Uses MongoDB $expr conditional update so concurrent uploads cannot exceed the limit.
 * Returns the updated organization document, or null if quota would be exceeded.
 */
async function reserveQuota(organizationId, bytes) {
  if (!bytes || bytes <= 0) {
    return Organization.findById(organizationId);
  }

  return Organization.findOneAndUpdate(
    {
      _id: organizationId,
      isActive: true,
      $expr: {
        $lte: [{ $add: ['$storageUsedBytes', bytes] }, '$storageQuotaBytes'],
      },
    },
    { $inc: { storageUsedBytes: bytes } },
    { new: true }
  );
}

/**
 * Atomically releases `bytes` back to the organization's available quota.
 * Clamps at zero so storageUsedBytes can never go negative.
 */
async function releaseQuota(organizationId, bytes) {
  if (!bytes || bytes <= 0) {
    return Organization.findById(organizationId);
  }

  const updated = await Organization.findOneAndUpdate(
    { _id: organizationId },
    [
      {
        $set: {
          storageUsedBytes: {
            $max: [0, { $subtract: ['$storageUsedBytes', bytes] }],
          },
        },
      },
    ],
    { new: true }
  );

  return updated;
}

module.exports = { reserveQuota, releaseQuota };
