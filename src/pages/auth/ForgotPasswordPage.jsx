import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Leaf, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import FarmingBackdrop from '../../components/common/FarmingBackdrop';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const { sendPasswordReset } = useAuth();

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
      toast.success(t('auth.recoverySentToast', 'Recovery instructions sent to your email.'));
    } catch (error) {
      toast.error(error.message || t('auth.recoveryError', 'Could not process recovery request'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F9F4] flex items-center justify-center p-4 relative overflow-hidden">
      <FarmingBackdrop variant="farm" />

      <div className="w-full max-w-md relative z-10">
        <Link to="/" className="flex items-center gap-2.5 justify-center mb-7 group">
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-white/95 border border-white shadow-md">
            <div className="w-9 h-9 bg-forest-600 rounded-xl flex items-center justify-center shadow-sm group-hover:bg-forest-700 transition-all">
              <Leaf className="w-5 h-5 text-white" />
            </div>
            <span className="font-extrabold text-2xl text-[#17251F] tracking-tight">
              Sajha<span className="text-forest-600">Supply</span>
            </span>
          </div>
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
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
          {!sent ? (
            <>
              <h1 className="text-2xl font-bold text-[#17251F] mb-1 tracking-tight">{t('auth.forgotPasswordTitle', 'Forgot Password?')}</h1>
              <p className="text-[#64746B] text-xs mb-6">{t('auth.forgotPasswordSubtitle', 'Enter your registered email and Supabase will send a secure recovery link.')}</p>
              <form onSubmit={submit} className="space-y-4">
                <div>
                  <label className="label">{t('auth.registeredEmail', 'Registered Email Address')}</label>
                  <input
                    type="email"
                    className="input"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-xs shadow-md"
                >
                  {loading ? (
                    <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <>Send Recovery Link <ArrowRight className="w-4 h-4" /></>
                  )}
                </button>
              </form>
            </>
          ) : (
            <div className="text-center py-4">
              <div className="text-4xl mb-3">📧</div>
              <h2 className="text-xl font-bold text-[#17251F] mb-2 tracking-tight">Check your email</h2>
              <p className="text-[#64746B] text-xs mb-4">
                If <strong>{email}</strong> is registered, a Supabase password recovery email has been dispatched.
              </p>
            </div>
          )}
          <p className="text-center text-xs text-[#64746B] mt-6">
            Remembered your credentials?{' '}
            <Link to="/login" className="text-forest-700 font-bold hover:underline">
              Back to Login
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
