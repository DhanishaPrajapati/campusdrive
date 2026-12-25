const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { env } = require('../config/env');

/**
 * Strict multi-tenant JWT authentication middleware.
 *
 * SECURITY INVARIANT:
 * NEVER trust organizationId / tenantId from request body, query, params, or headers.
 * Always derive the user's authorized organization from the database record linked
 * to the verified JWT subject.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    let token = null;

    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.query && typeof req.query.token === 'string') {
      // Optional query param for direct browser iframe previews/downloads if needed
      token = req.query.token.trim();
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required. Please sign in to continue.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch (jwtErr) {
      return res.status(401).json({
        success: false,
        code: jwtErr.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID',
        message:
          jwtErr.name === 'TokenExpiredError'
            ? 'Your session has expired. Please sign in again.'
            : 'Invalid authentication token.',
      });
    }

    if (!decoded || !decoded.userId) {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_INVALID',
        message: 'Invalid authentication token payload.',
      });
    }

    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        code: 'USER_INACTIVE',
        message: 'Account not found or has been deactivated.',
      });
    }

    const organization = await Organization.findById(user.organizationId);
    if (!organization || !organization.isActive) {
      return res.status(403).json({
        success: false,
        code: 'ORG_INACTIVE',
        message: 'Your organization is currently unavailable.',
      });
    }

    // Authoritative server-derived tenant context
    req.user = user;
    req.organization = organization;
    req.tenantId = organization._id;

    // Explicitly strip any client-supplied tenantId/organizationId from body & query
    // so downstream handlers can never accidentally consume them.
    if (req.body && typeof req.body === 'object') {
      delete req.body.tenantId;
      delete req.body.organizationId;
    }
    if (req.query && typeof req.query === 'object') {
      delete req.query.tenantId;
      delete req.query.organizationId;
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { authenticate };
