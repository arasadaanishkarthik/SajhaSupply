import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Leaf, CheckCircle2, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';

export default function VerifyEmailPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const token = params.get('token_hash') || params.get('token') || '';
  const { currentUser, verifyEmail } = useAuth();
  const [status, setStatus] = useState(currentUser?.isEmailVerified ? 'success' : token ? 'loading' : 'missing');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (currentUser?.isEmailVerified) {
      return;
    }
    if (!token) return;
    let active = true;
    verifyEmail(token)
      .then(() => {
        if (active) setStatus('success');
      })
      .catch((err) => {
        if (active) {
          setStatus('error');
          setMessage(err.message || 'Verification link is invalid or expired.');
        }
      });
    return () => { active = false; };
  }, [token, verifyEmail, currentUser?.isEmailVerified]);

  const effectiveStatus = currentUser?.isEmailVerified ? 'success' : status;

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="ambient-glow-tl" />
      <div className="ambient-glow-br" />
      <div className="w-full max-w-md relative z-10">
        <Link to="/" className="flex items-center gap-2.5 justify-center mb-8 group">
          <div className="w-10 h-10 bg-forest-600 rounded-2xl flex items-center justify-center shadow-md shadow-forest-600/20">
            <Leaf className="w-5 h-5 text-white" />
          </div>
          <span className="font-extrabold text-2xl text-[#17251F] tracking-tight">
            Sajha<span className="text-forest-600">Supply</span>
          </span>
        </Link>
        <div className="glass-card p-8 border border-white/80 shadow-2xl text-center space-y-4">
          {effectiveStatus === 'loading' && (
            <>
              <div className="animate-spin w-8 h-8 border-4 border-forest-600 border-t-transparent rounded-full mx-auto" />
              <p className="text-sm text-[#64746B]">{t('auth.verifyingEmail', 'Verifying your email address...')}</p>
            </>
          )}
          {effectiveStatus === 'success' && (
            <>
              <CheckCircle2 className="w-12 h-12 text-forest-600 mx-auto" />
              <h1 className="text-xl font-bold text-[#17251F]">{t('auth.emailVerified', 'Email Verified')}</h1>
              <p className="text-xs text-[#64746B]">{t('auth.emailVerifiedDesc', 'Your account is verified. You can now place orders and join collective group buys.')}</p>
              <Link to="/login" className="btn-primary inline-block px-6 py-2.5 text-xs">{t('auth.continueToApp', 'Continue to SajhaSupply')}</Link>
            </>
          )}
          {(effectiveStatus === 'error' || effectiveStatus === 'missing') && (
            <>
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
              <h1 className="text-xl font-bold text-[#17251F]">{t('auth.verificationFailed', 'Verification Failed')}</h1>
              <p className="text-xs text-[#64746B]">{message || t('auth.missingVerificationToken', 'Missing verification token. Open the verification link from your email.')}</p>
              <Link to="/login" className="btn-secondary inline-block px-6 py-2.5 text-xs">{t('auth.returnToLogin', 'Return to Login')}</Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
