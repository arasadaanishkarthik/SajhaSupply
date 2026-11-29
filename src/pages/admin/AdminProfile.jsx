import { useState } from 'react';
import { ShieldCheck, Edit2, Save, X, User, Mail, Phone, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import LanguageSelector from '../../components/common/LanguageSelector';

export default function AdminProfile() {
  const { t } = useTranslation();
  const { currentUser, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: currentUser?.name || '',
    username: currentUser?.username || '',
    phone: currentUser?.phone || currentUser?.mobile || '',
  });

  const save = async () => {
    try {
      await updateProfile(form);
      setEditing(false);
      toast.success('Admin profile updated');
    } catch (err) {
      toast.error(err.message || 'Could not update profile');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/80">
        <div>
          <span className="badge bg-gray-100 text-gray-800 border border-gray-200 mb-1.5 inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> {t('roles.admin')}
          </span>
          <h2 className="text-2xl font-extrabold text-[#17251F] tracking-tight">{t('profile.profileSettings')}</h2>
        </div>
        {!editing ? (
          <button onClick={() => setEditing(true)} className="btn-secondary flex items-center gap-2 text-xs py-2 px-4 self-start">
            <Edit2 className="w-3.5 h-3.5" /> {t('profile.editProfile')}
          </button>
        ) : (
          <div className="flex gap-2">
            <button onClick={() => setEditing(false)} className="btn-ghost flex items-center gap-1 text-xs py-2 px-3">
              <X className="w-3.5 h-3.5" /> {t('common.cancel')}
            </button>
            <button onClick={save} className="btn-primary flex items-center gap-2 text-xs py-2 px-4">
              <Save className="w-3.5 h-3.5" /> {t('profile.saveChanges')}
            </button>
          </div>
        )}
      </div>

      <div className="glass-card p-6 border border-white/80 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label">{t('onboarding.fullName')}</label>
            {editing
              ? <input className="input text-xs" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              : <div className="px-3.5 py-2.5 bg-white/60 rounded-xl border border-white/80 text-xs flex items-center gap-2"><User className="w-4 h-4 text-[#64746B]" />{currentUser?.name || '—'}</div>}
          </div>
          <div>
            <label className="label">{t('auth.username')}</label>
            {editing
              ? <input className="input text-xs" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
              : <div className="px-3.5 py-2.5 bg-white/60 rounded-xl border border-white/80 text-xs flex items-center gap-2"><User className="w-4 h-4 text-forest-600" />{currentUser?.username ? `@${currentUser.username}` : '—'}</div>}
          </div>
          <div>
            <label className="label">Email</label>
            <div className="px-3.5 py-2.5 bg-white/60 rounded-xl border border-white/80 text-xs flex items-center gap-2 text-[#64746B]">
              <Mail className="w-4 h-4" />{currentUser?.email || '—'}
            </div>
          </div>
          <div>
            <label className="label">{t('onboarding.mobileNumber')}</label>
            {editing
              ? <input className="input text-xs" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
              : <div className="px-3.5 py-2.5 bg-white/60 rounded-xl border border-white/80 text-xs flex items-center gap-2"><Phone className="w-4 h-4 text-[#64746B]" />{currentUser?.phone || currentUser?.mobile || '—'}</div>}
          </div>
        </div>

        <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-[#17251F]">
            <Globe className="w-4 h-4 text-forest-600" /> {t('profile.preferredLanguage')}
          </div>
          <LanguageSelector />
        </div>
      </div>
    </div>
  );
}
