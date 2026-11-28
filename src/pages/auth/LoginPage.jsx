import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Leaf, ArrowRight, Sparkles, ShieldCheck } from 'lucide-react';
import { getPostAuthRoute, useAuth } from '../../context/AuthContext';
import { demoCredentials } from '../../data/users';
import { toast } from 'sonner';

const rolePaths = {
  shopkeeper: '/dashboard/shopkeeper/overview',
  supplier: '/dashboard/supplier/overview',
  delivery: '/dashboard/delivery/overview',
  admin: '/dashboard/admin/overview',
};

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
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

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-8 border border-white/80 shadow-2xl"
        >
          <h1 className="text-2xl font-bold text-[#17251F] mb-1 tracking-tight">Welcome back</h1>
          <p className="text-[#64746B] text-sm mb-6">Sign in with Supabase Auth to your collective procurement account</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="label">Email address</label>
              <input
                type="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  className="input pr-10"
                  placeholder="Enter password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64746B] hover:text-[#17251F]"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-xs font-semibold text-forest-700 hover:underline">
                Forgot password?
              </Link>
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
        </motion.div>
      </div>
    </div>
  );
}
