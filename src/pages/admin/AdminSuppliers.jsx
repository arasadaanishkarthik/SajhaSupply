import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Star, FileText } from 'lucide-react';
import { apiRequest, getApiBase, getAuthToken, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { suppliers as seedSuppliers } from '../../data/suppliers';
import { toast } from 'sonner';

const DEMO_SUPPLIERS_KEY = 'sajha_demo_suppliers_v1';

const getDemoSuppliers = () => {
  try {
    const raw = localStorage.getItem(DEMO_SUPPLIERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch { /* ignore */ }
  const normalized = seedSuppliers.map((s) => ({
    ...s,
    company: s.name,
    name: s.contact,
    supplierDescription: s.description,
    productCategories: s.categories,
    verificationStatus: s.verified ? 'verified' : 'pending',
  }));
  try { localStorage.setItem(DEMO_SUPPLIERS_KEY, JSON.stringify(normalized)); } catch { /* ignore */ }
  return normalized;
};

export default function AdminSuppliers() {
  const { t } = useTranslation();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLocal = useCallback(() => {
    setList(getDemoSuppliers());
  }, []);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    if (isLocalDemoActive()) {
      loadLocal();
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/admin/users?role=supplier');
      setList(Array.isArray(data) ? data : []);
    } catch (err) {
      if (isApiUnavailable(err)) {
        loadLocal();
      } else {
        toast.error(err.message || 'Could not load suppliers');
      }
    } finally {
      setLoading(false);
    }
  }, [loadLocal]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const toggleDemoVerify = (s, next) => {
    const updated = getDemoSuppliers().map((item) => (item.id === s.id ? { ...item, verificationStatus: next } : item));
    try { localStorage.setItem(DEMO_SUPPLIERS_KEY, JSON.stringify(updated)); } catch { /* ignore */ }
    setList(updated);
    toast.success(`Supplier ${next}`);
  };

  const toggleVerify = async (s) => {
    const next = s.verificationStatus === 'verified' ? 'rejected' : 'verified';
    if (isLocalDemoActive()) {
      toggleDemoVerify(s, next);
      return;
    }
    try {
      await apiRequest(`/admin/users/${s.id}/verify`, { method: 'PATCH', body: { verificationStatus: next } });
      toast.success(`Supplier ${next}`);
      loadSuppliers();
    } catch (err) {
      if (isApiUnavailable(err)) {
        toggleDemoVerify(s, next);
      } else {
        toast.error(err.message || 'Action failed');
      }
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{t('admin.supplierDirectoryTitle', 'Supplier Verification & Directory')}</h2>
        <p className="text-sm text-gray-500">{t('admin.supplierDirectorySub', 'Approve or review wholesale suppliers in your environment')}</p>
      </div>

      {loading ? (
        <div className="card p-6 text-sm text-gray-500">Loading suppliers...</div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map(s => (
            <div key={s.id} className="card p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-forest-600 flex items-center justify-center font-bold text-white text-sm">
                    {s.avatar || 'SP'}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">{s.company || s.name}</h3>
                    <div className="text-xs text-gray-500">{s.location || s.village || 'Hub'}</div>
                  </div>
                </div>
                <span className="flex items-center gap-0.5 text-xs font-bold text-amber-600">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {s.rating || 4.5}
                </span>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed line-clamp-2">{s.supplierDescription || 'Registered SajhaSupply supplier.'}</p>

              <div className="text-[11px] text-gray-500 space-y-1">
                {(s.businessType || s.gstNumber) && (
                  <div>
                    {s.businessType || 'Supplier'}
                    {s.gstNumber ? ` · GSTIN: ${s.gstNumber}` : ''}
                  </div>
                )}
                {(s.address || s.pinCode) && (
                  <div className="truncate">{[s.address, s.pinCode ? `PIN ${s.pinCode}` : ''].filter(Boolean).join(' · ')}</div>
                )}
                {Array.isArray(s.productCategories) && s.productCategories.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {s.productCategories.slice(0, 4).map((cat) => (
                      <span key={cat} className="px-2 py-0.5 rounded-full bg-forest-50 text-forest-700 text-[10px] font-medium">
                        {cat}
                      </span>
                    ))}
                  </div>
                )}
                {Array.isArray(s.verificationDocumentUrls) && s.verificationDocumentUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {s.verificationDocumentUrls.map((url, idx) => (
                      <button
                        key={url}
                        type="button"
                        onClick={async () => {
                          const token = await getAuthToken();
                          const res = await fetch(`${getApiBase().replace(/\/api$/i, '')}${url}`, {
                            headers: token ? { Authorization: `Bearer ${token}` } : {},
                          });
                          if (!res.ok) {
                            toast.error('Could not preview KYC document');
                            return;
                          }
                          const blob = await res.blob();
                          const objUrl = URL.createObjectURL(blob);
                          window.open(objUrl, '_blank', 'noopener,noreferrer');
                        }}
                        className="inline-flex items-center gap-1 text-forest-700 font-semibold hover:underline"
                      >
                        <FileText className="w-3 h-3" /> Doc {idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                <div className="text-gray-500">{s.name} · {s.email}</div>
                <button
                  onClick={() => toggleVerify(s)}
                  className={`font-semibold px-2.5 py-1 rounded-lg text-xs ${
                    s.verificationStatus === 'verified' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {s.verificationStatus === 'verified' ? '✓ Verified' : 'Verify Supplier'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
