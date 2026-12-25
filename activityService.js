const ActivityLog = require('../models/ActivityLog');

/**
 * Non-blocking audit log writer scoped strictly by organizationId.
 */
async function logActivity({
  organizationId,
  actorId,
  action,
  targetType,
  targetId = null,
  targetName = '',
  details = '',
  metadata = {},
}) {
  try {
    await ActivityLog.create({
      organizationId,
      actorId,
      action,
      targetType,
      targetId,
      targetName: String(targetName || '').slice(0, 220),
      details: String(details || '').slice(0, 300),
      metadata,
    });
  } catch (err) {
    console.warn('[ActivityLog] Failed to record activity:', err.message);
  }
}

module.exports = { logActivity };
