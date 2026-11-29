import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { User, Store, MapPin, Phone, Mail, Edit2, Save, X, CheckCircle2, Globe } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../lib/api';
import LanguageSelector from '../../components/common/LanguageSelector';

export default function SKProfile() {
  const { t } = useTranslation();
  const { currentUser, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [stats, setStats] = useState({ totalOrders: null, totalSavings: null });
  const [form, setForm] = useState({
    name: currentUser?.name || '',
    username: currentUser?.username || '',
    phone: currentUser?.phone || currentUser?.mobile || '',
    email: currentUser?.email || '',
    shopName: currentUser?.shopName || '',
    shopType: currentUser?.shopType || '',
    address: currentUser?.address || '',
    village: currentUser?.village || '',
    district: currentUser?.district || '',
    state: currentUser?.state || '',
    pinCode: currentUser?.pinCode || '',
    gstNumber: currentUser?.gstNumber || '',
  });

  useEffect(() => {
    if (!currentUser || currentUser.isLocalDemo) return;
    apiRequest('/orders')
      .then((orders) => {
        if (!Array.isArray(orders)) return;
        const valid = orders.filter((o) => !['rejected', 'cancelled'].includes(o.status));
        setStats({
          totalOrders: valid.length,
          totalSavings: valid.reduce((sum, o) => sum + (o.totalSavings || 0), 0),
        });
      })
      .catch(() => {});
  }, [currentUser]);

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const save = async () => {
    try {
      const payload = { ...form };
      delete payload.email;
      await updateProfile(payload);
      setEditing(false);
      toast.success('Shop profile updated successfully!');
    } catch (err) {
      toast.error(err.message || 'Failed to update profile');
    }
  };

  const fields = [
    { key: 'name', label: t('onboarding.fullName'), icon: User },
    { key: 'username', label: t('auth.username'), icon: User },
    { key: 'email', label: 'Registered Email', icon: Mail, type: 'email', readOnly: true },
    { key: 'phone', label: t('onboarding.mobileNumber'), icon: Phone },
    { key: 'shopName', label: t('onboarding.shopName'), icon: Store },
    { key: 'shopType', label: t('onboarding.shopType'), icon: Store },
    { key: 'address', label: t('onboarding.address'), icon: MapPin },
    { key: 'village', label: t('onboarding.villageOrCity'), icon: MapPin },
    { key: 'district', label: t('onboarding.district'), icon: MapPin },
    { key: 'state', label: t('onboarding.state'), icon: MapPin },
    { key: 'pinCode', label: t('onboarding.pinCode'), icon: MapPin },
    { key: 'gstNumber', label: t('onboarding.gstOptional'), icon: Store },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/80">
        <div>
          <span className="badge bg-forest-100/80 text-forest-800 border border-forest-200 mb-1.5">
            {t('roles.shopkeeper')}
          </span>
          <h2 className="text-2xl font-extrabold text-[#17251F] tracking-tight">{t('profile.profileSettings')}</h2>
          <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
            Manage your rural business profile, username, contact numbers, and preferred language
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
        <div className="w-16 h-16 bg-forest-600 rounded-2xl flex items-center justify-center shadow-md shadow-forest-600/20 text-white text-2xl font-extrabold">
          {currentUser?.avatar || 'RY'}
        </div>
        <div>
          <div className="text-xl font-bold text-[#17251F] tracking-tight">{currentUser?.name}</div>
          {currentUser?.username && (
            <div className="text-xs text-forest-700 font-semibold">@{currentUser.username}</div>
          )}
          <div className="text-xs text-[#64746B] mt-0.5 font-medium">{currentUser?.shopName}</div>
          <div className="text-xs text-[#64746B] mt-1 flex items-center gap-1">
            <MapPin className="w-3 h-3 text-forest-600" /> {[currentUser?.village, currentUser?.district, currentUser?.state].filter(Boolean).join(', ')}
          </div>
          {currentUser?.isVerified && (
            <span className="mt-2 inline-flex items-center gap-1 text-[11px] bg-green-100/80 text-green-800 px-2.5 py-0.5 rounded-full font-bold border border-green-200">
              <CheckCircle2 className="w-3 h-3 text-green-700" /> Verified Village Shopkeeper
            </span>
          )}
        </div>
      </div>

      <div className="glass-card p-6 border border-white/80">
        <h3 className="font-bold text-sm text-[#17251F] mb-4">Contact &amp; Location Settings</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          {fields.map((f) => (
            <div key={f.key}>
              <label className="label">{f.label}</label>
              {editing && !f.readOnly ? (
                <input
                  type={f.type || 'text'}
                  className="input text-xs"
                  value={form[f.key]}
                  onChange={(e) => set(f.key, f.key === 'username' ? e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') : e.target.value)}
                />
              ) : (
                <div className="flex items-center gap-2 px-3.5 py-2.5 bg-white/60 rounded-xl border border-white/80 text-xs text-[#17251F] font-medium">
                  <f.icon className="w-4 h-4 text-[#64746B] flex-shrink-0" />
                  <span>{f.key === 'phone' ? (currentUser?.phone || currentUser?.mobile || '—') : (currentUser?.[f.key] || '—')}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="pt-4 mt-4 border-t border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-[#17251F]">
            <Globe className="w-4 h-4 text-forest-600" /> {t('profile.preferredLanguage')}
          </div>
          <LanguageSelector />
        </div>
      </div>

      <div className="glass-card p-6 border border-white/80">
        <h3 className="font-bold text-sm text-[#17251F] mb-3">Account Procurement Summary</h3>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total Orders', val: stats.totalOrders ?? currentUser?.totalOrders ?? 0 },
            { label: t('cart.wholesaleSavings'), val: `₹${(stats.totalSavings ?? currentUser?.totalSavings ?? 0).toLocaleString()}` },
            { label: 'Member Since', val: (currentUser?.createdAt || currentUser?.joinedDate || '2026-01').slice(0, 7) },
          ].map((s, i) => (
            <div key={i} className="text-center p-3.5 bg-white/60 rounded-xl border border-white/80">
              <div className="font-extrabold text-forest-700 text-lg tracking-tight">{s.val}</div>
              <div className="text-[11px] text-[#64746B] font-medium mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
