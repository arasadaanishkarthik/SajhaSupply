import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Leaf, ArrowRight, Sparkles, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { demoCredentials } from '../../data/users';
import FarmingBackdrop from '../../components/common/FarmingBackdrop';
import { toast } from 'sonner';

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
};

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState(null);
  const [focusedField, setFocusedField] = useState(null);
  const { login } = useAuth();
  const navigate = useNavigate();

  const rolePaths = {
    shopkeeper: '/dashboard/shopkeeper/overview',
    supplier: '/dashboard/supplier/overview',
    delivery: '/dashboard/delivery/overview',
    admin: '/dashboard/admin/overview',
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    await new Promise(r => setTimeout(r, 600));
    const result = login(email, password);
    setLoading(false);
    if (result.success) {
      toast.success(`Welcome back, ${result.user.name.split(' ')[0]}!`);
      navigate(rolePaths[result.user.role] || '/');
    } else {
      toast.error(result.error || 'Login failed');
    }
  };

  const fillDemo = (cred) => {
    setEmail(cred.email);
    setPassword(cred.password);
    setSelectedRole(cred.role);
  };

  return (
    <div className="min-h-screen bg-[#F5F9F4] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Pleasant farming & crops backdrop */}
      <FarmingBackdrop variant="farm" />

      <div className="w-full max-w-md relative z-10">
        {/* Animated Logo Pill */}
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
            </motion.p>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
