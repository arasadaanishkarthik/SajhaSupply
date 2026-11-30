import { CANONICAL_ROLES, hasPermission, normalizeRole } from '../config/permissions.js';

export function requireRole(...allowedRoles) {
  const normalizedAllowed = new Set(allowedRoles.map(normalizeRole).filter(Boolean));
  if (normalizedAllowed.has(CANONICAL_ROLES.ADMIN)) {
    normalizedAllowed.add(CANONICAL_ROLES.SUPER_ADMIN);
  }

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const userRole = req.canonicalRole || normalizeRole(req.user.role);
    if (!userRole || !normalizedAllowed.has(userRole)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ROLE',
        message: 'Access forbidden',
      });
    }

    return next();
  };
}

export function authorize(permission) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    if (req.user.isSuspended || req.user.accountStatus === 'suspended' || req.user.accountStatus === 'disabled') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_DISABLED',
        message: req.user.suspensionReason || 'Your account has been suspended or disabled.',
      });
    }

    const canonicalRole = req.canonicalRole || normalizeRole(req.user.role);
    if (!hasPermission({ canonicalRole, permissions: req.permissions }, permission)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_PERMISSION',
        message: `Missing required permission: ${permission}`,
      });
    }

    return next();
  };
}

export function requireOwnership(getOwnerId, { allowRoles = [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN] } = {}) {
  const normalizedBypass = new Set(allowRoles.map(normalizeRole).filter(Boolean));

  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const userRole = req.canonicalRole || normalizeRole(req.user.role);
    if (userRole && normalizedBypass.has(userRole)) {
      return next();
    }

    try {
      const ownerId = await getOwnerId(req);
      if (!ownerId || String(ownerId) !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN_OWNERSHIP',
          message: 'Access forbidden: you do not own this resource',
        });
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
