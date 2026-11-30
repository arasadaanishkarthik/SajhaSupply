import { CANONICAL_ROLES, isValidRole, normalizeRole } from '../config/permissions.js';

export function isUserProfileComplete(user) {
  if (!user) return false;
  if (typeof user.profileCompleted === 'boolean') return user.profileCompleted;
  return isValidRole(user.role);
}

export function isPartnerVerified(user) {
  if (!user) return false;
  const canonicalRole = normalizeRole(user.role);
  if (canonicalRole !== CANONICAL_ROLES.PRODUCER && canonicalRole !== CANONICAL_ROLES.DELIVERY) {
    return true;
  }
  if (!isUserProfileComplete(user)) return false;
  return (
    user.verificationStatus === 'verified' &&
    user.accountStatus !== 'pending' &&
    user.accountStatus !== 'pending_verification' &&
    user.accountStatus !== 'pending_profile' &&
    user.accountStatus !== 'rejected' &&
    !user.isSuspended
  );
}
