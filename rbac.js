/**
 * Role-based access control middleware.
 * Roles:
 *  - admin: Full control (files, folders, versions, sharing, team roles, org quota settings)
 *  - member: Upload, version, organize, share, soft-delete files & folders
 *  - viewer: View, preview, and download files only
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: `This action requires one of the following roles: ${allowedRoles.join(', ')}.`,
      });
    }

    return next();
  };
}

module.exports = { requireRole };
