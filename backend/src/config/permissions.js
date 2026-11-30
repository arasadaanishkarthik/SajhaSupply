export const CANONICAL_ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  MODERATOR: 'moderator',
  DELIVERY: 'delivery',
  PRODUCER: 'producer',
  BUYER: 'buyer',
});

export const ALL_CANONICAL_ROLES = Object.freeze(Object.values(CANONICAL_ROLES));

export const LEGACY_ROLE_MAP = Object.freeze({
  supplier: CANONICAL_ROLES.PRODUCER,
  shopkeeper: CANONICAL_ROLES.BUYER,
});

export const CANONICAL_TO_LEGACY_MAP = Object.freeze({
  [CANONICAL_ROLES.PRODUCER]: 'supplier',
  [CANONICAL_ROLES.BUYER]: 'shopkeeper',
});

export const ALL_SUPPORTED_ROLES = Object.freeze([
  ...ALL_CANONICAL_ROLES,
  ...Object.keys(LEGACY_ROLE_MAP),
]);

export const PERMISSIONS = Object.freeze({
  MARKETPLACE_VIEW: 'marketplace:view',
  ADMIN_MANAGE: 'admin:manage',
  USERS_MANAGE: 'users:manage',
  USERS_VERIFY: 'users:verify',
  USERS_SUSPEND: 'users:suspend',
  PROFILE_MANAGE_OWN: 'profile:manage:own',
  PRODUCT_CREATE_OWN: 'product:create:own',
  PRODUCT_UPDATE_OWN: 'product:update:own',
  PRODUCT_DELETE_OWN: 'product:delete:own',
  PRODUCT_MODERATE: 'product:moderate',
  LISTINGS_REVIEW_REPORTED: 'listings:review:reported',
  ENQUIRY_CREATE: 'enquiry:create',
  ENQUIRY_RESPOND_OWN: 'enquiry:respond:own',
  ENQUIRY_READ_OWN: 'enquiry:read:own',
  ORDER_CREATE: 'order:create',
  ORDER_MANAGE_OWN: 'order:manage:own',
  ORDER_READ_ALL: 'order:read:all',
  DELIVERY_ASSIGN: 'delivery:assign',
  DELIVERY_UPDATE_ASSIGNED: 'delivery:update:assigned',
  DELIVERY_READ_ALL: 'delivery:read:all',
  COLLECTIVE_MANAGE: 'collective:manage',
  COLLECTIVE_CREATE: 'collective:create',
  COLLECTIVE_CONTRIBUTE: 'collective:contribute',
  DISPUTE_RESOLVE: 'dispute:resolve',
  SUPPORT_MANAGE: 'support:manage',
  ANALYTICS_VIEW_PLATFORM: 'analytics:view:platform',
  ANALYTICS_VIEW_LIMITED: 'analytics:view:limited',
  ANALYTICS_VIEW_OWN: 'analytics:view:own',
  SETTINGS_MANAGE_GLOBAL: 'settings:manage:global',
  SETTINGS_MANAGE_LIMITED: 'settings:manage:limited',
  AUDIT_VIEW: 'audit:view',
  VILLAGES_MANAGE: 'villages:manage',
});

const ADMIN_PERMISSIONS = [
  PERMISSIONS.MARKETPLACE_VIEW,
  PERMISSIONS.USERS_MANAGE,
  PERMISSIONS.USERS_VERIFY,
  PERMISSIONS.USERS_SUSPEND,
  PERMISSIONS.PROFILE_MANAGE_OWN,
  PERMISSIONS.PRODUCT_MODERATE,
  PERMISSIONS.LISTINGS_REVIEW_REPORTED,
  PERMISSIONS.ORDER_READ_ALL,
  PERMISSIONS.DELIVERY_ASSIGN,
  PERMISSIONS.DELIVERY_READ_ALL,
  PERMISSIONS.COLLECTIVE_MANAGE,
  PERMISSIONS.DISPUTE_RESOLVE,
  PERMISSIONS.SUPPORT_MANAGE,
  PERMISSIONS.ANALYTICS_VIEW_PLATFORM,
  PERMISSIONS.ANALYTICS_VIEW_LIMITED,
  PERMISSIONS.SETTINGS_MANAGE_LIMITED,
  PERMISSIONS.AUDIT_VIEW,
  PERMISSIONS.VILLAGES_MANAGE,
];

export const ROLE_PERMISSIONS = Object.freeze({
  [CANONICAL_ROLES.SUPER_ADMIN]: Object.freeze([
    ...ADMIN_PERMISSIONS,
    PERMISSIONS.ADMIN_MANAGE,
    PERMISSIONS.SETTINGS_MANAGE_GLOBAL,
  ]),
  [CANONICAL_ROLES.ADMIN]: Object.freeze(ADMIN_PERMISSIONS),
  [CANONICAL_ROLES.MODERATOR]: Object.freeze([
    PERMISSIONS.MARKETPLACE_VIEW,
    PERMISSIONS.PROFILE_MANAGE_OWN,
    PERMISSIONS.PRODUCT_MODERATE,
    PERMISSIONS.LISTINGS_REVIEW_REPORTED,
    PERMISSIONS.DISPUTE_RESOLVE,
    PERMISSIONS.SUPPORT_MANAGE,
    PERMISSIONS.ANALYTICS_VIEW_LIMITED,
  ]),
  [CANONICAL_ROLES.PRODUCER]: Object.freeze([
    PERMISSIONS.MARKETPLACE_VIEW,
    PERMISSIONS.PROFILE_MANAGE_OWN,
    PERMISSIONS.PRODUCT_CREATE_OWN,
    PERMISSIONS.PRODUCT_UPDATE_OWN,
    PERMISSIONS.PRODUCT_DELETE_OWN,
    PERMISSIONS.ENQUIRY_RESPOND_OWN,
    PERMISSIONS.ENQUIRY_READ_OWN,
    PERMISSIONS.ORDER_MANAGE_OWN,
    PERMISSIONS.COLLECTIVE_MANAGE,
    PERMISSIONS.COLLECTIVE_CONTRIBUTE,
    PERMISSIONS.ANALYTICS_VIEW_OWN,
  ]),
  [CANONICAL_ROLES.BUYER]: Object.freeze([
    PERMISSIONS.MARKETPLACE_VIEW,
    PERMISSIONS.PROFILE_MANAGE_OWN,
    PERMISSIONS.ENQUIRY_CREATE,
    PERMISSIONS.ENQUIRY_READ_OWN,
    PERMISSIONS.ORDER_CREATE,
    PERMISSIONS.ORDER_MANAGE_OWN,
    PERMISSIONS.COLLECTIVE_MANAGE,
    PERMISSIONS.COLLECTIVE_CREATE,
    PERMISSIONS.ANALYTICS_VIEW_OWN,
  ]),
  [CANONICAL_ROLES.DELIVERY]: Object.freeze([
    PERMISSIONS.MARKETPLACE_VIEW,
    PERMISSIONS.PROFILE_MANAGE_OWN,
    PERMISSIONS.DELIVERY_UPDATE_ASSIGNED,
    PERMISSIONS.ANALYTICS_VIEW_OWN,
  ]),
});

export function normalizeRole(role) {
  if (!role || typeof role !== 'string') return null;
  const trimmed = role.trim().toLowerCase();
  if (LEGACY_ROLE_MAP[trimmed]) return LEGACY_ROLE_MAP[trimmed];
  if (ALL_CANONICAL_ROLES.includes(trimmed)) return trimmed;
  return null;
}

export function toLegacyRole(role) {
  const canonical = normalizeRole(role);
  if (!canonical) return null;
  return CANONICAL_TO_LEGACY_MAP[canonical] || canonical;
}

export function isValidRole(role) {
  return normalizeRole(role) !== null;
}

export function getPermissionsForRole(role) {
  const canonical = normalizeRole(role);
  if (!canonical) return [];
  return [...(ROLE_PERMISSIONS[canonical] || [])];
}

export function getEffectivePermissions(user) {
  if (!user) return [];
  const base = new Set(getPermissionsForRole(user.canonicalRole || user.role));
  if (Array.isArray(user.customPermissions)) {
    for (const perm of user.customPermissions) {
      if (perm) base.add(perm);
    }
  }
  if (Array.isArray(user.revokedPermissions)) {
    for (const perm of user.revokedPermissions) {
      base.delete(perm);
    }
  }
  return [...base];
}

export function hasPermission(userOrRole, permission) {
  if (!permission) return false;
  if (typeof userOrRole === 'string') {
    return getPermissionsForRole(userOrRole).includes(permission);
  }
  if (!userOrRole) return false;
  if (Array.isArray(userOrRole.permissions)) {
    return userOrRole.permissions.includes(permission);
  }
  return getPermissionsForRole(userOrRole.canonicalRole || userOrRole.role).includes(permission);
}
