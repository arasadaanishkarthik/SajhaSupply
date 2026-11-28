export function isUserProfileComplete(user) {
  if (!user) return false;
  if (typeof user.profileCompleted === 'boolean') return user.profileCompleted;
  return Boolean(user.role && ['shopkeeper', 'supplier', 'delivery', 'admin'].includes(user.role));
}

export function isPartnerVerified(user) {
  if (!user) return false;
  if (user.role !== 'supplier' && user.role !== 'delivery') return true;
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
