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

  // Enforce first-time profile setup & supplier verification for real Supabase accounts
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
  }

  if (role && currentUser.role !== role) {
    return <Navigate to={getPostAuthRoute(currentUser)} replace />;
  }

  return children;
}
