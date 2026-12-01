import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useProducts, loadDemoProducts, saveDemoProducts } from '../../hooks/useProducts';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { toast } from 'sonner';

export default function SupplierPricing() {
  const { t } = useTranslation();
  const { products, loading, refresh } = useProducts({ mine: true });
  const [tierMap, setTierMap] = useState({});
  const [savingId, setSavingId] = useState('');

  useEffect(() => {
    const initial = {};
    for (const p of products) {
      initial[p.id] = p.bulkTiers?.length
        ? p.bulkTiers
        : [
            { minQty: Math.max(10, Math.round((p.minBulkQty || 50) * 0.5)), price: Math.round((p.unitPrice + p.bulkPrice) / 2), label: 'Bronze' },
            { minQty: p.minBulkQty || 50, price: p.bulkPrice, label: 'Silver' },
            { minQty: (p.minBulkQty || 50) * 2, price: Math.max(1, Math.round(p.bulkPrice * 0.94)), label: 'Gold' },
          ];
    }
    setTierMap(initial);
  }, [products]);

  const updateTier = (itemId, tierIdx, field, value) => {
    setTierMap(prev => {
      const current = [...(prev[itemId] || [])];
      current[tierIdx] = { ...current[tierIdx], [field]: Number(value) };
      return { ...prev, [itemId]: current };
    });
  };

  const saveDemoTiers = (itemId) => {
    const next = loadDemoProducts().map(p =>
      p.id === itemId ? { ...p, bulkTiers: tierMap[itemId] || [] } : p
    );
    saveDemoProducts(next);
    toast.success('Volume discount tiers saved!');
    refresh();
  };

  const handleSaveProductTiers = async (itemId) => {
    setSavingId(itemId);
    if (isLocalDemoActive()) {
      saveDemoTiers(itemId);
      setSavingId('');
      return;
    }
    try {
      await apiRequest(`/products/${itemId}`, {
        method: 'PATCH',
        body: { bulkTiers: tierMap[itemId] || [] },
      });
      toast.success('Volume discount tiers saved to database!');
      refresh();
    } catch (err) {
      if (isApiUnavailable(err)) {
        saveDemoTiers(itemId);
      } else {
        toast.error(err.message || 'Could not update tiers');
      }
    } finally {
      setSavingId('');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{t('supplier.pricingTitle', 'Bulk Pricing & Volume Tiers')}</h2>
        <p className="text-sm text-gray-500">{t('supplier.pricingSub', 'Configure collective volume threshold discounts enforced on backend checkout & group pools')}</p>
      </div>

      {loading ? (
        <div className="card p-6 text-sm text-gray-500">{t('supplier.loadingProducts', 'Loading supplier products...')}</div>
      ) : (
        <div className="grid gap-4">
          {products.map(item => {
            const tiers = tierMap[item.id] || [];
            return (
              <div key={item.id} className="card p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-gray-100">
                  <div>
                    <h3 className="font-bold text-base text-gray-900">{item.name} ({item.variant})</h3>
                    <div className="text-xs text-gray-500">Retail Price: ₹{item.unitPrice} · Default Wholesale: ₹{item.bulkPrice}</div>
                  </div>
                  <button
                    onClick={() => handleSaveProductTiers(item.id)}
                    disabled={savingId === item.id}
                    className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5 self-start"
                  >
                    <Save className="w-3.5 h-3.5" /> {savingId === item.id ? 'Saving...' : 'Save Tiers'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {tiers.map((tier, idx) => {
                    const discount = item.unitPrice > 0 ? Math.round(((item.unitPrice - tier.price) / item.unitPrice) * 100) : 0;
                    return (
                      <div key={idx} className="bg-page border border-gray-200 rounded-xl p-3.5 space-y-2">
                        <div className="text-xs font-bold text-gray-700">{tier.label || `Tier ${idx + 1}`}</div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-gray-500">Min Qty:</span>
                          <input
                            type="number"
                            className="input py-1 px-2 text-xs w-24"
                            value={tier.minQty}
                            onChange={e => updateTier(item.id, idx, 'minQty', e.target.value)}
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-gray-600">₹</span>
                          <input
                            type="number"
                            className="input py-1.5 px-2.5 text-sm font-bold text-gray-900"
                            value={tier.price}
                            onChange={e => updateTier(item.id, idx, 'price', e.target.value)}
                          />
                        </div>
                        <div className="text-xs font-medium text-forest-600">
                          {discount}% off retail (Saves ₹{Math.max(0, item.unitPrice - tier.price)}/{item.unit})
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
