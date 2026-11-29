import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { Edit2, Save, X, User, Mail, Phone, Car, CheckCircle2, Globe } from 'lucide-react';
import { toast } from 'sonner';
import LanguageSelector from '../../components/common/LanguageSelector';

export default function DeliveryProfile() {
  const { t } = useTranslation();
  const { currentUser, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: currentUser?.name || '',
    username: currentUser?.username || '',
    email: currentUser?.email || '',
    phone: currentUser?.phone || currentUser?.mobile || '',
    vehicleType: currentUser?.vehicleType || '',
    vehicleNumber: currentUser?.vehicleNumber || '',
    licenseNumber: currentUser?.licenseNumber || '',
  });
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const save = async () => {
    try {
      const payload = { ...form };
      delete payload.email;
      await updateProfile(payload);
      setEditing(false);
      toast.success('Delivery profile updated!');
    } catch (err) {
      toast.error(err.message || 'Failed to update profile');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/80">
        <div>
          <span className="badge bg-amber-100/80 text-amber-800 border border-amber-200 mb-1.5">
            {t('roles.delivery')}
          </span>
          <h2 className="text-2xl font-extrabold text-[#17251F] tracking-tight">{t('profile.profileSettings')}</h2>
          <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
            Manage your transport identity, vehicle permits, and language settings
          </p>
        </div>
        {!editing ? (
          <button onClick={() => setEditing(true)} className="btn-secondary flex items-center gap-2 text-xs py-2 px-4 self-start sm:self-auto">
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

      <div className="glass-card p-6 flex items-center gap-5 border border-white/80">
        <div className="w-16 h-16 bg-amber-brand rounded-2xl flex items-center justify-center shadow-md shadow-amber-500/20 text-white text-2xl font-extrabold">
          {currentUser?.avatar || 'SV'}
        </div>
        <div>
          <div className="text-xl font-bold text-[#17251F] tracking-tight">{currentUser?.name}</div>
          {currentUser?.username && (
            <div className="text-xs text-forest-700 font-semibold">@{currentUser.username}</div>
          )}
          <div className="text-xs text-[#64746B] font-medium">{currentUser?.vehicleType || 'Transport'} · {currentUser?.vehicleNumber || '—'}</div>
          <div className="mt-2 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] bg-green-100/80 text-green-800 px-2.5 py-0.5 rounded-full font-bold border border-green-200">
              <CheckCircle2 className="w-3 h-3 text-green-700" /> {currentUser?.isVerified ? 'Verified Partner' : 'Pending KYC'}
            </span>
            <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
              ★ {currentUser?.rating ?? 4.5} Rating ({currentUser?.completedDeliveries ?? 0} Trips)
            </span>
          </div>
        </div>
      </div>

      <div className="glass-card p-6 border border-white/80 space-y-4">
        <h3 className="font-bold text-sm text-[#17251F] mb-2">Driver &amp; Vehicle Credentials</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            { key: 'name', label: t('onboarding.fullName'), icon: User },
            { key: 'username', label: t('auth.username'), icon: User },
            { key: 'email', label: 'Dispatch Email', icon: Mail, readOnly: true },
            { key: 'phone', label: t('onboarding.mobileNumber'), icon: Phone },
            { key: 'vehicleType', label: 'Transport Vehicle Model', icon: Car },
            { key: 'vehicleNumber', label: 'License Plate Registration', icon: Car },
            { key: 'licenseNumber', label: 'Driving License No.', icon: Car },
          ].map(f => (
            <div key={f.key}>
              <label className="label">{f.label}</label>
              {editing && !f.readOnly
                ? <input className="input text-xs" value={form[f.key]} onChange={e => set(f.key, f.key === 'username' ? e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') : e.target.value)} />
                : (
                  <div className="flex items-center gap-2 px-3.5 py-2.5 bg-white/60 rounded-xl border border-white/80 text-xs text-[#17251F] font-medium">
                    <f.icon className="w-4 h-4 text-[#64746B]" />
                    <span>{f.key === 'phone' ? (currentUser?.phone || currentUser?.mobile || '—') : (currentUser?.[f.key] || '—')}</span>
                  </div>
                )
              }
            </div>
          ))}
        </div>

        <div className="pt-4 mt-2 border-t border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-[#17251F]">
            <Globe className="w-4 h-4 text-forest-600" /> {t('profile.preferredLanguage')}
          </div>
          <LanguageSelector />
        </div>
      </div>
    </div>
  );
}
