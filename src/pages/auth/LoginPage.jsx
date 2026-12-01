import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Leaf, ArrowRight, Sparkles, ShieldCheck, Check } from 'lucide-react';
import { getPostAuthRoute, useAuth } from '../../context/AuthContext';
import { demoCredentials } from '../../data/users';
import FarmingBackdrop from '../../components/common/FarmingBackdrop';
import LanguageSelector from '../../components/common/LanguageSelector';
import TwoFactorOtpCard, { generateOtpCode, maskContact } from '../../components/auth/TwoFactorOtpCard';
import { sendOtpVerifiedEmail } from '../../services/emailService';
import { toast } from 'sonner';

const cardStagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.07, delayChildren: 0.12 } },
};

const fieldFade = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
};

const LOGIN_ROLES = {
  shopkeeper: 'Buyer / Shopkeeper',
  supplier: 'Producer / Supplier',
  delivery: 'Delivery Partner',
  moderator: 'Moderator',
  admin: 'Admin',
  super_admin: 'Super Admin',
};

export default function LoginPage() {
  const { t } = useTranslation();
  const { role: routeRole } = useParams();
  const expectedRole = LOGIN_ROLES[routeRole] ? routeRole : null;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState(null);
  const [focusedField, setFocusedField] = useState(null);
  const [otpChallenge, setOtpChallenge] = useState(null);
  const {
    currentUser,
    isLoading,
    login,
    logout,
    localDemoLogin,
    loginWithGoogle,
    supabaseDemoEnabled,
    supabaseDemoAccounts,
  } = useAuth();
  const navigate = useNavigate();
  const localDemoEnabled = import.meta.env.VITE_ENABLE_LOCAL_DEMO !== 'false';

  if (!otpChallenge && !isLoading && currentUser && (!expectedRole || currentUser.role === expectedRole)) {
    return <Navigate to={getPostAuthRoute(currentUser)} replace />;
  }

  const startOtpChallenge = (user, fallbackEmail = '') => {
    setOtpChallenge({
      user,
      contactLabel: maskContact(user, fallbackEmail),
      code: generateOtpCode(),
    });
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const result = await login(email, password, expectedRole);
      if (!result.success) {
        toast.error(result.error || 'Login failed');
        return;
      }
      startOtpChallenge(result.user, email);
    } catch (error) {
      toast.error(error.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    try {
      const result = await loginWithGoogle();
      if (!result.success) {
        toast.error(result.error || 'Google Sign-In failed');
        setGoogleLoading(false);
      }
    } catch (error) {
      toast.error(error.message || 'Google Sign-In failed');
      setGoogleLoading(false);
    }
  };

  const handleLocalDemoQuickLogin = (credential) => {
    if (expectedRole && credential.role !== expectedRole) {
      toast.error(`This is not a ${LOGIN_ROLES[expectedRole]} account.`);
      return;
    }
    setSelectedRole(credential.role);
    setEmail(credential.email);
    setPassword(credential.password);
    const result = localDemoLogin(credential.email, credential.password);
    if (!result.success) {
      toast.error(result.error || 'Local demo login failed');
      return;
    }
    startOtpChallenge(result.user, credential.email);
  };

  return (
    <div className="min-h-screen bg-[#F5F9F4] flex items-center justify-center p-4 relative overflow-hidden">
      <FarmingBackdrop variant="farm" />

      <div className="w-full max-w-md relative z-10">
        <motion.div
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        >
          <Link to="/" className="flex items-center gap-2.5 justify-center mb-7 group">
            <motion.div
              whileHover={{ y: -2, scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-white/95 border border-white shadow-md"
            >
              <motion.div
                animate={{ rotate: [0, -6, 4, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                className="w-9 h-9 bg-forest-600 rounded-xl flex items-center justify-center shadow-sm group-hover:bg-forest-700 transition-colors"
              >
                <Leaf className="w-5 h-5 text-white" />
              </motion.div>
              <span className="font-extrabold text-2xl text-[#17251F] tracking-tight">
                Sajha<span className="text-forest-600">Supply</span>
              </span>
            </motion.div>
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden bg-white/95 backdrop-blur-md rounded-3xl p-8 border border-white/90 shadow-[0_24px_60px_rgba(13,46,34,0.22)]"
        >
          <motion.div
            aria-hidden="true"
            className="absolute top-0 left-0 right-0 h-1.5"
            style={{
              background: 'linear-gradient(90deg, #174C38, #53A263, #F4B860, #2F7655, #174C38)',
              backgroundSize: '200% 100%',
            }}
            animate={{ backgroundPosition: ['0% 50%', '200% 50%'] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
          />
          <motion.svg
            viewBox="0 0 100 100"
            fill="none"
            aria-hidden="true"
            className="absolute -top-2 -right-2 w-24 h-24 text-forest-500/10 pointer-events-none"
            animate={{ rotate: [-2, 3, -2] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path d="M20 84 C32 48, 56 26, 90 14 C80 50, 56 72, 20 84 Z" fill="currentColor" />
            <path d="M22 82 C44 58, 64 40, 86 18" stroke="#174C38" strokeOpacity="0.18" strokeWidth="2.5" strokeLinecap="round" />
          </motion.svg>

          <motion.div variants={cardStagger} initial="hidden" animate="show" className="relative z-10">
            {otpChallenge ? (
              <TwoFactorOtpCard
                contactLabel={otpChallenge.contactLabel}
                activeCode={otpChallenge.code}
                onResend={() =>
                  setOtpChallenge((prev) => (prev ? { ...prev, code: generateOtpCode() } : prev))
                }
                onVerified={() => {
                  const target = getPostAuthRoute(otpChallenge.user);
                  sendOtpVerifiedEmail({
                    to_name: otpChallenge.user?.name,
                    to_email: otpChallenge.user?.email || email,
                    role: otpChallenge.user?.canonicalRole || otpChallenge.user?.role,
                    contactLabel: otpChallenge.contactLabel,
                    dashboardPath: target,
                  }).then((res) => {
                    if (res?.success && !res?.duplicate) {
                      toast.success('OTP verification email sent!');
                    }
                  });
                  setOtpChallenge(null);
                  navigate(target, { replace: true });
                }}
                onChangeAccount={async () => {
                  setOtpChallenge(null);
                  await logout();
                }}
              />
            ) : (
            <>
            <motion.div variants={fieldFade} className="flex items-start justify-between gap-2 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-[#17251F] mb-1 tracking-tight">
                  {expectedRole ? `${LOGIN_ROLES[expectedRole]} Login` : t('auth.welcomeBack')}
                </h1>
                <p className="text-[#64746B] text-xs sm:text-sm">
                  {currentUser && expectedRole && currentUser.role !== expectedRole
                    ? `You are signed in as ${LOGIN_ROLES[currentUser.role] || 'another role'}. Sign in with a ${LOGIN_ROLES[expectedRole]} account to continue.`
                    : t('auth.signInSubtitle')}
                </p>
              </div>
              <LanguageSelector compact />
            </motion.div>

            <form onSubmit={handleLogin} className="space-y-4">
              <motion.div variants={fieldFade} animate={{ scale: focusedField === 'email' ? 1.01 : 1 }}>
                <label htmlFor="login-email" className="label flex items-center justify-between">
                  <span>{t('auth.emailOrUsername')}</span>
                  {focusedField === 'email' && <span className="text-[10px] font-semibold text-forest-600 normal-case">Supabase Auth</span>}
                </label>
                <input
                  id="login-email"
                  type="text"
                  className="input"
                  placeholder={t('auth.emailOrUsernamePlaceholder')}
                  value={email}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="username"
                  required
                />
              </motion.div>

              <motion.div variants={fieldFade} animate={{ scale: focusedField === 'password' ? 1.01 : 1 }}>
                <label htmlFor="login-password" className="label flex items-center justify-between">
                  <span>{t('auth.password')}</span>
                  {focusedField === 'password' && <span className="text-[10px] font-semibold text-forest-600 normal-case">Protected</span>}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPw ? 'text' : 'password'}
                    className="input pr-10"
                    placeholder={t('auth.password')}
                    value={password}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPw((visible) => !visible)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64746B] hover:text-forest-700 transition-colors"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </motion.div>

              <motion.div variants={fieldFade} className="flex justify-end">
                <Link to="/forgot-password" className="text-xs font-semibold text-forest-700 hover:underline">
                  {t('auth.forgotPassword')}
                </Link>
              </motion.div>

              <motion.div variants={fieldFade}>
                <motion.button
                  type="submit"
                  disabled={loading || googleLoading}
                  whileHover={{ scale: 1.015, boxShadow: '0 10px 26px rgba(23, 76, 56, 0.28)' }}
                  whileTap={{ scale: 0.985 }}
                  className="group relative overflow-hidden btn-primary w-full flex items-center justify-center gap-2 py-3 shadow-md disabled:opacity-60"
                >
                  <span aria-hidden="true" className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/25 to-transparent" />
                  {loading ? (
                    <span className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <span className="relative z-10 flex items-center gap-2">
                      {t('auth.signIn')} <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </span>
                  )}
                </motion.button>
              </motion.div>
            </form>

            {!expectedRole && <motion.div variants={fieldFade} className="mt-4">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading || googleLoading}
                className="btn-secondary w-full flex items-center justify-center gap-2.5 py-2.5 text-xs font-bold disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
                </svg>
                {googleLoading ? t('common.loading') : t('auth.continueWithGoogle')}
              </button>
            </motion.div>}

            {localDemoEnabled && (
              <motion.div variants={fieldFade} className="mt-6 pt-6 border-t border-forest-100/80">
                <p className="text-xs text-[#64746B] font-bold uppercase tracking-wider mb-1 text-center flex items-center justify-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Local Demo Mode
                </p>
                <p className="text-[11px] text-[#64746B] text-center mb-3">
                  Offline preview accounts; these do not authenticate with the backend.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {demoCredentials.filter((credential) => !expectedRole || credential.role === expectedRole).map((credential) => {
                    const selected = selectedRole === credential.role;
                    return (
                      <motion.button
                        key={credential.role}
                        type="button"
                        whileHover={{ y: -2, scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => handleLocalDemoQuickLogin(credential)}
                        className={`group flex items-center gap-2 p-2.5 rounded-xl transition-colors text-left shadow-xs border ${
                          selected ? 'bg-forest-50 border-forest-500 ring-2 ring-forest-500/20' : 'bg-forest-50/45 hover:bg-forest-50/95 border-forest-200/80 hover:border-forest-400/80'
                        }`}
                      >
                        <span className="text-lg transition-transform duration-200 group-hover:scale-110">{credential.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-bold text-[#17251F] truncate">{credential.label}</span>
                          <span className="block text-[10px] text-[#64746B] truncate">{credential.name.split(' ')[0]}</span>
                        </span>
                        {selected && <Check className="w-4 h-4 text-forest-700 shrink-0" />}
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {supabaseDemoEnabled && supabaseDemoAccounts.length > 0 && (
              <motion.div variants={fieldFade} className="mt-5 pt-4 border-t border-gray-100/80">
                <p className="text-[11px] text-forest-700 font-bold uppercase tracking-wider mb-2 text-center flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-forest-600" /> Supabase Demo Accounts
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {supabaseDemoAccounts.filter((account) => !expectedRole || account.role === expectedRole).map((account) => (
                    <button
                      key={account.role}
                      type="button"
                      onClick={() => {
                        const credential = demoCredentials.find((item) => item.role === account.role);
                        setEmail(account.username || account.email);
                        setPassword(credential?.password || '');
                        toast.info(`Demo username and password filled for ${account.shortLabel || account.role}. Select Sign In to continue.`);
                      }}
                      className="flex items-center gap-2 p-2 bg-forest-50/60 hover:bg-forest-50 border border-forest-100 rounded-xl text-left text-xs"
                    >
                      <span>{account.icon || '👤'}</span>
                      <span className="min-w-0">
                        <span className="block font-bold text-[#17251F] truncate">{account.shortLabel || account.role}</span>
                        <span className="block text-[10px] text-[#64746B] truncate">{account.username ? `@${account.username}` : account.email}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {!expectedRole && (
              <motion.div variants={fieldFade} className="mt-6 pt-5 border-t border-forest-100/80 text-center">
                <p className="text-[10px] uppercase tracking-wider font-bold text-[#64746B] mb-2">Role-specific login</p>
                <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
                  {Object.entries(LOGIN_ROLES).map(([role, label]) => (
                    <Link key={role} to={`/login/${role}`} className="text-xs text-forest-700 font-semibold hover:underline">{label}</Link>
                  ))}
                </div>
              </motion.div>
            )}

            {expectedRole === 'admin' ? (
              <motion.p variants={fieldFade} className="text-center text-[11px] text-[#64746B] mt-6">
                Admin accounts are provisioned by an authorized administrator.
              </motion.p>
            ) : (
              <motion.p variants={fieldFade} className="text-center text-xs text-[#64746B] mt-6">
                Don&apos;t have an account?{' '}
                <Link to="/register" className="text-forest-700 font-bold hover:underline">Register here</Link>
              </motion.p>
            )}
            </>
            )}
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
