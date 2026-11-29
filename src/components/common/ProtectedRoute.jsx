import { Navigate } from 'react-router-dom';
import { useAuth, getPostAuthRoute } from '../../context/AuthContext';

export default function ProtectedRoute({ children, role }) {
  const { currentUser, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAF8]">
        <div className="animate-spin w-8 h-8 border-4 border-forest-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!currentUser) return <Navigate to="/login" replace />;

  if (!currentUser.isLocalDemo) {
    if (!currentUser.profileCompleted || !currentUser.role) {
      return <Navigate to="/complete-profile" replace />;
    }
    if (
      currentUser.role === 'supplier' &&
      (currentUser.accountStatus === 'pending' ||
        currentUser.accountStatus === 'pending_verification' ||
        currentUser.accountStatus === 'rejected' ||
        currentUser.verificationStatus !== 'verified')
    ) {
      return <Navigate to="/supplier/pending-verification" replace />;
    }
    if (currentUser.role === 'delivery' && currentUser.verificationStatus !== 'verified') {
      return (
        <div className="min-h-screen bg-[#F8FAF8] flex items-center justify-center p-4">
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

  if (role && currentUser.role !== role) {
    return <Navigate to={getPostAuthRoute(currentUser)} replace />;
  }

  return children;
}
