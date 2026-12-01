import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';

export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { updatePassword } = useAuth();
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    if (loading) return;
    if (password.length < 8) {
      toast.error(t('validation.passwordMin', 'Password must be at least 8 characters.'));
      return;
    }
    if (password !== confirmPassword) {
      toast.error(t('validation.passwordsMismatch', 'Passwords do not match.'));
      return;
    }
    setLoading(true);
    try {
      await updatePassword(password);
      toast.success(t('auth.passwordUpdated', 'Password updated. You can now sign in.'));
      navigate('/login');
    } catch (error) {
      toast.error(error.message || t('auth.resetFailed', 'Could not reset password. Request a new recovery link.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="ambient-glow-tl" /><div className="ambient-glow-br" />
      <div className="w-full max-w-md relative z-10">
        <Link to="/" className="flex items-center gap-2.5 justify-center mb-8 group">
          <div className="w-10 h-10 bg-forest-600 rounded-2xl flex items-center justify-center shadow-md shadow-forest-600/20"><Leaf className="w-5 h-5 text-white" /></div>
          <span className="font-extrabold text-2xl text-[#17251F] tracking-tight">Sajha<span className="text-forest-600">Supply</span></span>
        </Link>
        <div className="glass-card p-8 border border-white/80 shadow-2xl">
          <h1 className="text-2xl font-bold text-[#17251F] mb-1 tracking-tight">{t('auth.chooseNewPassword', 'Choose a new password')}</h1>
          <p className="text-[#64746B] text-xs mb-6">{t('auth.chooseNewPasswordHint', 'Use at least 8 characters to update your Supabase account password.')}</p>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">{t('auth.newPassword')}</label>
              <input type="password" className="input" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required />
            </div>
            <div>
              <label className="label">{t('auth.confirmPassword', 'Confirm Password')}</label>
              <input type="password" className="input" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} minLength={8} required />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-xs shadow-md disabled:opacity-60">
              {loading ? <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" /> : <>{t('auth.updatePassword', 'Update Password')} <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>
          <p className="text-center text-xs text-[#64746B] mt-6">
            <Link to="/forgot-password" className="text-forest-700 font-bold hover:underline">{t('auth.requestAnotherLink', 'Request another recovery link')}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
