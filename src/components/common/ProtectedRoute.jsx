import { Navigate } from 'react-router-dom';
import { useAuth, getPostAuthRoute } from '../../context/AuthContext';
import { normalizeRole } from '../../lib/roles';

export default function ProtectedRoute({ children, role, roles }) {
  const { currentUser, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F5]">
        <div className="animate-spin w-8 h-8 border-4 border-forest-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!currentUser) return <Navigate to="/login" replace />;

  const canonical = normalizeRole(currentUser.canonicalRole || currentUser.role);

  if (!currentUser.isLocalDemo) {
    if (!currentUser.profileCompleted || !currentUser.role) {
      return <Navigate to="/complete-profile" replace />;
    }
    if (
      canonical === 'producer' &&
      (currentUser.accountStatus === 'pending' ||
        currentUser.accountStatus === 'pending_verification' ||
        currentUser.accountStatus === 'rejected' ||
        currentUser.verificationStatus !== 'verified')
    ) {
      return <Navigate to="/supplier/pending-verification" replace />;
    }
    if (canonical === 'delivery' && currentUser.verificationStatus !== 'verified') {
      return (
        <div className="min-h-screen bg-[#FAF9F5] flex items-center justify-center p-4">
          <div className="glass-card max-w-md p-8 text-center space-y-3 border border-white/80 shadow-xl">
            <h1 className="text-xl font-bold text-[#17251F]">Delivery Partner Approval Pending</h1>
            <p className="text-xs text-[#64746B]">
              Your delivery partner account status is <strong>{currentUser.verificationStatus}</strong>. Admin verification is required before accessing delivery assignments.
            </p>
          </div>
        </div>
      );
    }
  }

  const allowedList = (roles || (role ? [role] : [])).map(normalizeRole).filter(Boolean);
  if (allowedList.length > 0) {
    const isSuperAdminOnAdmin = canonical === 'super_admin' && allowedList.includes('admin');
    if (!allowedList.includes(canonical) && !isSuperAdminOnAdmin) {
      return <Navigate to={getPostAuthRoute(currentUser)} replace />;
    }
  }

  return children;
}
