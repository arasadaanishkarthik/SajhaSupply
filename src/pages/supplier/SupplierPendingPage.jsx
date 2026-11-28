import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Leaf,
  Clock,
  ShieldAlert,
  RefreshCw,
  LogOut,
  Building2,
  MapPin,
  Tag,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';

export default function SupplierPendingPage() {
  const { currentUser, isLoading, refreshMe, logout } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAF8]">
        <div className="animate-spin w-8 h-8 border-4 border-forest-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (!currentUser.profileCompleted || !currentUser.role) {
    return <Navigate to="/complete-profile" replace />;
  }

  if (currentUser.role !== 'supplier') {
    return <Navigate to={`/dashboard/${currentUser.role}/overview`} replace />;
  }

  if (currentUser.accountStatus === 'active' && currentUser.verificationStatus === 'verified') {
    return <Navigate to="/dashboard/supplier/overview" replace />;
  }

  const isRejected =
    currentUser.verificationStatus === 'rejected' || currentUser.accountStatus === 'rejected';

  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      const updated = await refreshMe();
      if (updated?.accountStatus === 'active' && updated?.verificationStatus === 'verified') {
        toast.success('Your supplier account is approved!');
        navigate('/dashboard/supplier/overview', { replace: true });
      } else if (updated?.verificationStatus === 'rejected') {
        toast.error('Your supplier verification request was rejected. Contact support.');
      } else {
        toast.info('Your supplier application is still awaiting admin approval.');
      }
    } catch {
      toast.error('Unable to refresh approval status right now.');
    } finally {
      setChecking(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] py-8 px-4 relative overflow-hidden">
      <div className="ambient-glow-tl" />
      <div className="ambient-glow-br" />

      <div className="max-w-2xl mx-auto relative z-10 space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 bg-forest-600 rounded-2xl flex items-center justify-center shadow-md shadow-forest-600/20">
              <Leaf className="w-5 h-5 text-white" />
            </div>
            <span className="font-extrabold text-2xl text-[#17251F] tracking-tight">
              Sajha<span className="text-forest-600">Supply</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="btn-secondary flex items-center gap-1.5 text-xs py-2 px-3.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-7 sm:p-8 border border-white/80 shadow-2xl space-y-6"
        >
          <div className="text-center space-y-3">
            <div
              className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center ${
                isRejected ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
              }`}
            >
              {isRejected ? <ShieldAlert className="w-8 h-8" /> : <Clock className="w-8 h-8" />}
            </div>

            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                isRejected
                  ? 'bg-red-100 text-red-800 border border-red-200'
                  : 'bg-amber-100 text-amber-800 border border-amber-200'
              }`}
            >
              {isRejected ? 'Verification Rejected' : 'Pending Admin Verification'}
            </span>

            <h1 className="text-2xl font-extrabold text-[#17251F] tracking-tight">
              {isRejected
                ? 'Supplier Verification Needs Attention'
                : 'Your Supplier Account Is Under Review'}
            </h1>
            <p className="text-sm text-[#64746B] max-w-lg mx-auto leading-relaxed">
              {isRejected
                ? 'An administrator declined or paused your wholesale supplier verification. Please reach out to SajhaSupply support or wait for manual review.'
                : 'Thank you for submitting your wholesale business details. Supplier operations—adding catalog products, accepting collective bulk orders, and managing dispatches—unlock automatically after admin approval.'}
            </p>
          </div>

          <div className="bg-white/75 rounded-2xl border border-white/90 p-5 space-y-3 text-xs">
            <div className="font-bold text-[#17251F] text-sm">Submitted Business Profile</div>
            <div className="grid sm:grid-cols-2 gap-3 text-[#64746B]">
              <div className="flex items-start gap-2">
                <Building2 className="w-4 h-4 text-forest-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[#17251F]">{currentUser.company || currentUser.name}</div>
                  <div>{currentUser.businessType || 'Wholesale Supplier'}</div>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-forest-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[#17251F]">
                    {[currentUser.village, currentUser.district, currentUser.state].filter(Boolean).join(', ')}
                  </div>
                  <div>{currentUser.address}{currentUser.pinCode ? ` · PIN ${currentUser.pinCode}` : ''}</div>
                </div>
              </div>
            </div>

            {Array.isArray(currentUser.productCategories) && currentUser.productCategories.length > 0 && (
              <div className="flex items-start gap-2 pt-2 border-t border-gray-100">
                <Tag className="w-4 h-4 text-forest-600 shrink-0 mt-0.5" />
                <div className="flex flex-wrap gap-1.5">
                  {currentUser.productCategories.map((cat) => (
                    <span
                      key={cat}
                      className="px-2.5 py-0.5 rounded-full bg-forest-50 text-forest-800 border border-forest-100 font-medium"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-gray-100 text-[#64746B]">
              <span>GSTIN: <strong className="text-[#17251F]">{currentUser.gstNumber || 'Not provided'}</strong></span>
              <span className="inline-flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-forest-600" />
                Documents uploaded: <strong className="text-[#17251F]">{currentUser.verificationDocumentUrls?.length || 0}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleCheckStatus}
              disabled={checking}
              className="btn-primary flex-1 py-3 flex items-center justify-center gap-2 text-xs font-bold"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Checking Approval Status...' : 'Check Approval Status'}
            </button>
            <Link to="/explore" className="btn-secondary py-3 px-5 text-xs font-bold text-center">
              Browse Public Catalog
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
