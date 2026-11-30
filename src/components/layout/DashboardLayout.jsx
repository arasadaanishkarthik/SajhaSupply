import { useState } from 'react';
import { AlertTriangle, Mail, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import DashboardNavbar from '../navigation/DashboardNavbar';
import { useAuth } from '../../context/AuthContext';
import { normalizeRole } from '../../lib/roles';

export default function DashboardLayout({ tabs, basePath, children }) {
  const { t } = useTranslation();
  const { currentUser, resendVerification, refreshMe } = useAuth();
  const [sending, setSending] = useState(false);
  const { pathname } = useLocation();

  const handleResend = async () => {
    setSending(true);
    try {
      await resendVerification();
      toast.success('Verification email sent via Supabase. Check your inbox.');
    } catch (err) {
      toast.error(err.message || 'Failed to resend verification email');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] relative">
      <div className="ambient-glow-tl" />
      <div className="ambient-glow-br" />

      <DashboardNavbar tabs={tabs} basePath={basePath} />

      <main className="relative z-10 pt-28 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
          {currentUser && !currentUser.isLocalDemo && !currentUser.isEmailVerified && (
            <div className="bg-amber-50/95 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-amber-900">{t('auth.verifyEmailBanner')}</div>
                  <div className="text-[11px] text-amber-800 mt-0.5">
                    Verify <strong>{currentUser.email}</strong> via the link sent by Supabase to place orders or create/join collective groups.
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => refreshMe().then(() => toast.info('Session refreshed'))}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-forest-600 text-white px-3 py-1.5 rounded-xl hover:bg-forest-700"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> {t('auth.iveVerified')}
                </button>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-white text-amber-900 border border-amber-300 px-3 py-1.5 rounded-xl hover:bg-amber-100/70 disabled:opacity-60"
                >
                  <Mail className="w-3.5 h-3.5" /> {sending ? t('common.loading') : t('auth.resendVerification')}
                </button>
              </div>
            </div>
          )}

          {currentUser && !currentUser.isLocalDemo && (normalizeRole(currentUser.role) === 'producer' || normalizeRole(currentUser.role) === 'delivery') && currentUser.verificationStatus !== 'verified' && (
            <div className="bg-blue-50/90 border border-blue-200 rounded-2xl p-3.5 text-xs text-blue-900 font-medium">
              Partner account status: <strong className="uppercase">{currentUser.verificationStatus}</strong>. Admin verification is required before publishing catalog items or accepting delivery assignments.
            </div>
          )}

          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="w-full min-w-0"
          >
            {children}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
