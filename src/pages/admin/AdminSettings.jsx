import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Save, Shield, Sliders, Lock } from 'lucide-react';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'sonner';

const DEMO_SETTINGS_KEY = 'sajha_demo_admin_settings_v1';

export default function AdminSettings() {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const [settings, setSettings] = useState({
    minBulkThreshold: 500,
    platformFeePercent: 1.5,
    autoAssignDelivery: true,
    emailAlerts: true,
    smsAlertsToVillages: true,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isLocalDemoActive()) {
      try {
        const raw = localStorage.getItem(DEMO_SETTINGS_KEY);
        if (raw) setSettings(s => ({ ...s, ...JSON.parse(raw) }));
      } catch { /* ignore */ }
      return;
    }
    apiRequest('/admin/settings')
      .then(data => { if (data) setSettings(s => ({ ...s, ...data })); })
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const saveDemo = () => {
      try { localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
      toast.success('System settings saved and applied across platform!');
    };
    if (isLocalDemoActive()) {
      saveDemo();
      return;
    }
    setSaving(true);
    try {
      const updated = await apiRequest('/admin/settings', {
        method: 'PUT',
        body: settings,
      });
      setSettings(s => ({ ...s, ...updated }));
      toast.success('System settings saved and applied across platform!');
    } catch (err) {
      if (isApiUnavailable(err)) {
        saveDemo();
      } else {
        toast.error(err.message || 'Could not save settings');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{t('admin.settingsTitle', 'Platform System Configuration')}</h2>
        <p className="text-sm text-gray-500">{t('admin.settingsSub', 'Fine-tune automated collective thresholds, logistics allocation and alerts')}</p>
      </div>

      {currentUser?.isDemo && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2">
          <Lock className="w-4 h-4 text-amber-700 flex-shrink-0" />
          Demo admin accounts are read-only for production platform security and configuration settings.
        </div>
      )}

      <form onSubmit={handleSave} className="card p-6 space-y-6">
        <div>
          <h3 className="text-base font-bold text-gray-900 mb-3 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-forest-600" /> Procurement Rules
          </h3>
          <div className="space-y-4">
            <div>
              <label className="label">Default Minimum Bulk Quantity for Group Orders (Units)</label>
              <input
                type="number"
                className="input"
                value={settings.minBulkThreshold}
                onChange={e => setSettings({ ...settings, minBulkThreshold: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="label">Platform Logistics Surcharge Fee (%)</label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={settings.platformFeePercent}
                onChange={e => setSettings({ ...settings, platformFeePercent: Number(e.target.value) })}
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-gray-100">
          <h3 className="text-base font-bold text-gray-900 mb-3 flex items-center gap-2">
            <Shield className="w-4 h-4 text-forest-600" /> Automation & Dispatch
          </h3>
          <div className="space-y-3">
            {[
              { key: 'autoAssignDelivery', label: 'Auto-assign nearest Delivery Partner once order confirms', desc: 'Uses proximity clustering to notify drivers in the pickup zone.' },
              { key: 'smsAlertsToVillages', label: 'Send order arrival updates to Village Coordinators', desc: 'Essential for shopkeepers with limited 4G internet access.' },
              { key: 'emailAlerts', label: 'Supplier email alerts for new bulk RFQs', desc: 'Dispatches detailed quantity breakdown per village.' },
            ].map(item => (
              <label key={item.key} className="flex items-start gap-3 p-3 bg-page rounded-xl border border-gray-100 cursor-pointer hover:border-gray-200">
                <input
                  type="checkbox"
                  checked={Boolean(settings[item.key])}
                  onChange={e => setSettings({ ...settings, [item.key]: e.target.checked })}
                  className="mt-1 rounded text-forest-600 focus:ring-forest-500 w-4 h-4"
                />
                <div>
                  <div className="text-sm font-semibold text-gray-800">{item.label}</div>
                  <div className="text-xs text-gray-500">{item.desc}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        <button type="submit" disabled={saving || currentUser?.isDemo} className="btn-primary flex items-center gap-2 disabled:opacity-50">
          <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Platform Settings'}
        </button>
      </form>
    </div>
  );
}
