import { useCallback, useEffect, useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { villages as demoVillages } from '../../data/villages';
import { Modal } from '../../components/common/UIComponents';
import { toast } from 'sonner';

export default function AdminVillages() {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    district: '',
    state: 'Uttar Pradesh',
    activeShopkeepers: 10,
    collectionCenterAddress: '',
    pinCode: '',
  });

  const loadVillages = useCallback(async () => {
    if (currentUser?.isLocalDemo || isLocalDemoActive()) {
      setList(demoVillages);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest('/admin/villages');
      setList(Array.isArray(res) ? res : []);
    } catch (err) {
      if (isApiUnavailable(err)) {
        setList(demoVillages);
      } else {
        toast.error(err.message || 'Could not load village hubs');
        setList([]);
      }
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadVillages();
  }, [loadVillages]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (currentUser?.isLocalDemo) {
      setList(prev => [...prev, { id: `v-${Date.now()}`, ...form, totalOrders: 0, totalSavings: 0 }]);
      setModalOpen(false);
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/admin/villages', { method: 'POST', body: form });
      toast.success(`Village hub ${form.name} registered!`);
      setModalOpen(false);
      setForm({ name: '', district: '', state: 'Uttar Pradesh', activeShopkeepers: 10, collectionCenterAddress: '', pinCode: '' });
      loadVillages();
    } catch (err) {
      toast.error(err.message || 'Could not register village hub');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">{t('admin.villageHubs')}</h2>
          <p className="text-sm text-gray-500">Persistent village distribution nodes, PIN codes, and collective procurement savings</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary flex items-center gap-2 self-start text-xs">
          <Plus className="w-4 h-4" /> {t('admin.addVillageHub')}
        </button>
      </div>

      {loading ? (
        <div className="card p-6 text-xs text-gray-500">{t('common.loading')}</div>
      ) : list.length === 0 ? (
        <div className="card p-6 text-xs text-gray-500">{t('common.noData')}</div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map(v => (
            <div key={v.id} className="card p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-base text-gray-900">
                    <MapPin className="w-4 h-4 text-forest-600" /> {v.name}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">{v.district}, {v.state}{v.pinCode || v.pincode ? ` · PIN ${v.pinCode || v.pincode}` : ''}</div>
                </div>
                <span className="badge bg-forest-50 text-forest-700">Active Hub</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-page p-3 rounded-xl border border-gray-100">
                <div>
                  <span className="text-gray-400">Active Shopkeepers</span>
                  <div className="font-extrabold text-sm text-gray-900">{v.activeShopkeepers || 0}</div>
                </div>
                <div>
                  <span className="text-gray-400">Total Savings</span>
                  <div className="font-extrabold text-sm text-forest-600">₹{(v.totalSavings || 0).toLocaleString()}</div>
                </div>
              </div>

              <div className="space-y-1 text-xs text-gray-600 pt-1">
                {v.collectionCenterAddress && (
                  <div className="text-gray-500 truncate">{v.collectionCenterAddress}</div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-400">Total Orders:</span>
                  <span className="font-semibold text-gray-800">{v.totalOrders || 0}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={t('admin.addVillageHub')}>
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="label">{t('onboarding.villageOrCity')}</label>
            <input className="input" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Anandpur" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t('onboarding.district')}</label>
              <input className="input" required value={form.district} onChange={e => setForm({ ...form, district: e.target.value })} placeholder="e.g. Sitapur" />
            </div>
            <div>
              <label className="label">{t('onboarding.state')}</label>
              <input className="input" required value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} placeholder="Uttar Pradesh" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t('onboarding.pinCode')}</label>
              <input className="input" value={form.pinCode} onChange={e => setForm({ ...form, pinCode: e.target.value })} placeholder="261001" />
            </div>
            <div>
              <label className="label">Active Shopkeepers</label>
              <input type="number" min={0} className="input" value={form.activeShopkeepers} onChange={e => setForm({ ...form, activeShopkeepers: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label className="label">Collection Hub Address</label>
            <input className="input" value={form.collectionCenterAddress} onChange={e => setForm({ ...form, collectionCenterAddress: e.target.value })} placeholder="Panchayat Bhavan Hub" />
          </div>
          <div className="flex gap-3 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary flex-1">{t('common.cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? t('common.loading') : t('common.save')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
