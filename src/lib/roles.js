export function normalizeRole(role) {
  if (!role || typeof role !== 'string') return null;
  const r = role.trim().toLowerCase();
  if (r === 'supplier') return 'producer';
  if (r === 'shopkeeper') return 'buyer';
  if (['super_admin', 'admin', 'moderator', 'delivery', 'producer', 'buyer'].includes(r)) {
    return r;
  }
  return null;
}

export function dashboardBaseForRole(role) {
  const canonical = normalizeRole(role);
  switch (canonical) {
    case 'producer':
      return '/dashboard/supplier';
    case 'delivery':
      return '/dashboard/delivery';
    case 'moderator':
      return '/dashboard/moderator';
    case 'admin':
      return '/dashboard/admin';
    case 'super_admin':
      return '/dashboard/super-admin';
    case 'buyer':
    default:
      return '/dashboard/shopkeeper';
  }
}

