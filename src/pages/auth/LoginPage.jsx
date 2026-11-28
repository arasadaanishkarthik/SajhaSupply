import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
<<<<<<< HEAD
import { Eye, EyeOff, Leaf, ArrowRight, Sparkles, ShieldCheck } from 'lucide-react';
import { getPostAuthRoute, useAuth } from '../../context/AuthContext';
=======
import { Eye, EyeOff, Leaf, ArrowRight, Sparkles, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
>>>>>>> origin/main
import { demoCredentials } from '../../data/users';
import FarmingBackdrop from '../../components/common/FarmingBackdrop';
import { toast } from 'sonner';

<<<<<<< HEAD
const rolePaths = {
  shopkeeper: '/dashboard/shopkeeper/overview',
  supplier: '/dashboard/supplier/overview',
  delivery: '/dashboard/delivery/overview',
  admin: '/dashboard/admin/overview',
=======
const cardStagger = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.07, delayChildren: 0.12 },
  },
};

const fieldFade = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
>>>>>>> origin/main
};

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
<<<<<<< HEAD
  const [googleLoading, setGoogleLoading] = useState(false);
  const {
    currentUser,
    isLoading,
    login,
    localDemoLogin,
    loginWithGoogle,
    supabaseDemoEnabled,
    supabaseDemoAccounts,
  } = useAuth();
=======
  const [selectedRole, setSelectedRole] = useState(null);
  const [focusedField, setFocusedField] = useState(null);
  const { login } = useAuth();
>>>>>>> origin/main
  const navigate = useNavigate();

  const localDemoEnabled = import.meta.env.VITE_ENABLE_LOCAL_DEMO !== 'false';

  if (!isLoading && currentUser && !currentUser.isLocalDemo) {
    return <Navigate to={getPostAuthRoute(currentUser)} replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    if (result.success) {
      toast.success(`Welcome back, ${result.user.name.split(' ')[0]}!`);
      navigate(getPostAuthRoute(result.user), { replace: true });
    } else {
      toast.error(result.error || 'Login failed');
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    const result = await loginWithGoogle();
    if (!result.success) {
      setGoogleLoading(false);
      toast.error(result.error || 'Google Sign-In failed');
    }
  };

  const handleLocalDemoQuickLogin = (cred) => {
    setEmail(cred.email);
    setPassword(cred.password);
<<<<<<< HEAD
    const result = localDemoLogin(cred.email, cred.password);
    if (result.success) {
      toast.success(`Local Demo Mode: ${result.user.name} (${cred.label})`);
      navigate(rolePaths[result.user.role] || '/');
    } else {
      toast.error(result.error || 'Local demo login failed');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="ambient-glow-tl" />
      <div className="ambient-glow-br" />

      <div className="w-full max-w-md relative z-10">
        <Link to="/" className="flex items-center gap-2.5 justify-center mb-8 group">
          <div className="w-10 h-10 bg-forest-600 rounded-2xl flex items-center justify-center shadow-md shadow-forest-600/20 group-hover:bg-forest-700 transition-all">
            <Leaf className="w-5 h-5 text-white" />
          </div>
          <span className="font-extrabold text-2xl text-[#17251F] tracking-tight">
            Sajha<span className="text-forest-600">Supply</span>
          </span>
        </Link>

=======
    setSelectedRole(cred.role);
  };

  return (
    <div className="min-h-screen bg-[#F5F9F4] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Pleasant farming & crops backdrop */}
      <FarmingBackdrop variant="farm" />

      <div className="w-full max-w-md relative z-10">
        {/* Animated Logo Pill */}
>>>>>>> origin/main
        <motion.div
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        >
<<<<<<< HEAD
          <h1 className="text-2xl font-bold text-[#17251F] mb-1 tracking-tight">Welcome back</h1>
          <p className="text-[#64746B] text-sm mb-6">Sign in with Supabase Auth to your collective procurement account</p>
=======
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
>>>>>>> origin/main

        {/* Animated Login Box */}
        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden bg-white/95 backdrop-blur-md rounded-3xl p-8 border border-white/90 shadow-[0_24px_60px_rgba(13,46,34,0.22)]"
        >
          {/* Pleasant flowing harvest-green & sunlight top shimmer bar */}
          <motion.div
            aria-hidden="true"
            className="absolute top-0 left-0 right-0 h-1.5"
            style={{
              background:
                'linear-gradient(90deg, #174C38, #53A263, #F4B860, #2F7655, #174C38)',
              backgroundSize: '200% 100%',
            }}
            animate={{ backgroundPosition: ['0% 50%', '200% 50%'] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
          />

          {/* Subtle swaying botanical leaf motif in card top-right */}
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
            <motion.div variants={fieldFade}>
              <h1 className="text-2xl font-bold text-[#17251F] mb-1 tracking-tight">Welcome back</h1>
              <p className="text-[#64746B] text-sm mb-6">Sign in to your collective procurement account</p>
            </motion.div>

            <form onSubmit={handleLogin} className="space-y-4">
              <motion.div
                variants={fieldFade}
                animate={{ scale: focusedField === 'email' ? 1.01 : 1 }}
                transition={{ duration: 0.2 }}
              >
                <label className="label flex items-center justify-between">
                  <span>Email address</span>
                  {focusedField === 'email' && (
                    <motion.span
                      initial={{ opacity: 0, x: 4 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="text-[10px] font-semibold text-forest-600 normal-case"
                    >
                      Entering email
                    </motion.span>
                  )}
                </label>
                <input
                  type="email"
                  className="input"
                  placeholder="you@example.com"
                  value={email}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </motion.div>

              <motion.div
                variants={fieldFade}
                animate={{ scale: focusedField === 'password' ? 1.01 : 1 }}
                transition={{ duration: 0.2 }}
              >
                <label className="label flex items-center justify-between">
                  <span>Password</span>
                  {focusedField === 'password' && (
                    <motion.span
                      initial={{ opacity: 0, x: 4 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="text-[10px] font-semibold text-forest-600 normal-case"
                    >
                      Protected
                    </motion.span>
                  )}
                </label>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    className="input pr-10"
                    placeholder="Enter password"
                    value={password}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    onChange={e => setPassword(e.target.value)}
                    required
                  />
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() => setShowPw(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64746B] hover:text-forest-700 transition-colors"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </motion.button>
                </div>
              </motion.div>

              <motion.div variants={fieldFade} className="flex justify-end">
                <Link to="/forgot-password" className="text-xs font-semibold text-forest-700 hover:underline">
                  Forgot password?
                </Link>
              </motion.div>

              <motion.div variants={fieldFade}>
                <motion.button
                  type="submit"
                  disabled={loading}
                  whileHover={{ scale: 1.015, boxShadow: '0 10px 26px rgba(23, 76, 56, 0.28)' }}
                  whileTap={{ scale: 0.985 }}
                  className="group relative overflow-hidden btn-primary w-full flex items-center justify-center gap-2 py-3 shadow-md"
                >
                  {/* Soft sunlight sweep on button hover */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/25 to-transparent"
                  />
                  {loading ? (
                    <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <span className="relative z-10 flex items-center gap-2">
                      Sign In
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </span>
                  )}
                </motion.button>
              </motion.div>
            </form>

            {/* Quick Demo Credentials */}
            <motion.div variants={fieldFade} className="mt-6 pt-6 border-t border-forest-100/80">
              <p className="text-xs text-[#64746B] font-bold uppercase tracking-wider mb-3 text-center flex items-center justify-center gap-1.5">
                <motion.span
                  animate={{ rotate: [0, 14, -10, 0], scale: [1, 1.15, 1] }}
                  transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-flex"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                </motion.span>
                One-Click Demo Login
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {demoCredentials.map((cred, idx) => {
                  const isChosen = selectedRole === cred.role;
                  return (
                    <motion.button
                      key={cred.role}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.35 + idx * 0.05, duration: 0.35 }}
                      whileHover={{ y: -2, scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => fillDemo(cred)}
                      className={`group flex items-center gap-2 p-2.5 rounded-xl transition-colors text-left shadow-xs border ${
                        isChosen
                          ? 'bg-forest-50 border-forest-500 ring-2 ring-forest-500/20'
                          : 'bg-forest-50/45 hover:bg-forest-50/95 border-forest-200/80 hover:border-forest-400/80'
                      }`}
                    >
                      <span className="text-lg transition-transform duration-200 group-hover:scale-110">
                        {cred.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#17251F] truncate">{cred.label}</div>
                        <div className="text-[10px] text-[#64746B] truncate">{cred.name.split(' ')[0]}</div>
                      </div>
                      {isChosen && (
                        <motion.span
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="w-4 h-4 rounded-full bg-forest-600 text-white flex items-center justify-center shrink-0"
                        >
                          <Check className="w-2.5 h-2.5" />
                        </motion.span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>

            <motion.p variants={fieldFade} className="text-center text-xs text-[#64746B] mt-6">
              Don't have an account?{' '}
              <Link to="/register" className="text-forest-700 font-bold hover:underline">
                Register here
              </Link>
<<<<<<< HEAD
            </div>
            <button
              type="submit"
              disabled={loading || googleLoading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-3 shadow-md"
            >
              {loading ? (
                <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
              ) : (
                <>Sign In <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>

          {/* Google OAuth via Supabase */}
          <div className="mt-4">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading || googleLoading}
              className="btn-secondary w-full flex items-center justify-center gap-2.5 py-2.5 text-xs font-bold"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
              </svg>
              {googleLoading ? 'Redirecting to Google...' : 'Continue with Google'}
            </button>
          </div>

          {/* Preserved Local Demo Mode (Offline Backup) */}
          {localDemoEnabled && (
            <div className="mt-6 pt-6 border-t border-gray-100/80">
              <p className="text-xs text-[#64746B] font-bold uppercase tracking-wider mb-1 text-center flex items-center justify-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Local Demo Mode (Backup)
              </p>
              <p className="text-[11px] text-[#64746B] text-center mb-3">
                Offline UI preview using preserved local mock data (does not issue backend API tokens)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {demoCredentials.map(cred => (
                  <button
                    key={cred.role}
                    type="button"
                    onClick={() => handleLocalDemoQuickLogin(cred)}
                    className="flex items-center gap-2 p-2.5 bg-white/60 hover:bg-white/90 border border-white/80 rounded-xl transition-all text-left shadow-xs hover:shadow-sm"
                  >
                    <span className="text-lg">{cred.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#17251F] truncate">{cred.label}</div>
                      <div className="text-[10px] text-[#64746B] truncate">{cred.name.split(' ')[0]}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Supabase Demo Mode (Development / Linked Supabase Accounts) */}
          {supabaseDemoEnabled && supabaseDemoAccounts.length > 0 && (
            <div className="mt-5 pt-4 border-t border-gray-100/80">
              <p className="text-[11px] text-forest-700 font-bold uppercase tracking-wider mb-2 text-center flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-forest-600" /> Supabase Demo Accounts (Real Auth)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {supabaseDemoAccounts.map(acc => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      toast.info(`Filled ${acc.email}. Enter your configured demo password to sign in via Supabase.`);
                    }}
                    className="flex items-center gap-2 p-2 bg-forest-50/60 hover:bg-forest-50 border border-forest-100 rounded-xl text-left text-xs"
                  >
                    <span>{acc.icon}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-[#17251F] truncate">{acc.shortLabel}</div>
                      <div className="text-[10px] text-[#64746B] truncate">{acc.email}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-center text-xs text-[#64746B] mt-6">
            Don't have an account?{' '}
            <Link to="/register" className="text-forest-700 font-bold hover:underline">
              Register here
            </Link>
          </p>
=======
            </motion.p>
          </motion.div>
>>>>>>> origin/main
        </motion.div>
      </div>
    </div>
  );
}
