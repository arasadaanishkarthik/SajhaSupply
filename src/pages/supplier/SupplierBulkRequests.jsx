import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, X, Users, MapPin } from 'lucide-react';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { groupOrders as seedGroupOrders } from '../../data/groupOrders';
import { Badge, ProgressBar } from '../../components/common/UIComponents';
import { toast } from 'sonner';

const DEMO_GROUPS_KEY = 'sajha_demo_group_orders_v1';

function getDemoGroups() {
  try {
    const raw = JSON.parse(localStorage.getItem(DEMO_GROUPS_KEY) || 'null');
    if (Array.isArray(raw) && raw.length > 0) return raw;
  } catch {
    // ignore
  }
  return seedGroupOrders;
}

export default function SupplierBulkRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLocal = useCallback(() => {
    setRequests(
      getDemoGroups().map(g => ({ ...g, unit: g.unit || 'units' }))
    );
  }, []);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    if (isLocalDemoActive()) {
      loadLocal();
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/group-orders?mine=true');
      setRequests(Array.isArray(data) ? data : []);
    } catch (err) {
      if (isApiUnavailable(err)) {
        loadLocal();
      } else {
        toast.error(err.message || 'Could not load bulk requests');
      }
    } finally {
      setLoading(false);
    }
  }, [loadLocal]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const applyDemoAction = (id, action) => {
    const nextStatus = action === 'accept' ? 'confirmed' : action === 'processing' ? 'processing' : 'rejected';
    const next = getDemoGroups().map(g => (g.id === id ? { ...g, status: nextStatus } : g));
    localStorage.setItem(DEMO_GROUPS_KEY, JSON.stringify(next));
    setRequests(next.map(g => ({ ...g, unit: g.unit || 'units' })));
    toast.success(action === 'accept' ? 'Bulk order confirmed & stock reserved!' : action === 'processing' ? 'Marked as processing' : 'Bulk request declined');
  };

  const handleAction = async (id, action) => {
    if (isLocalDemoActive()) {
      applyDemoAction(id, action);
      return;
    }
    try {
      await apiRequest(`/group-orders/${id}/supplier-action`, {
        method: 'POST',
        body: { action },
      });
      toast.success(action === 'accept' ? 'Bulk order confirmed & stock reserved!' : action === 'processing' ? 'Marked as processing' : 'Bulk request declined');
      loadRequests();
    } catch (err) {
      if (isApiUnavailable(err)) {
        applyDemoAction(id, action);
      } else {
        toast.error(err.message || 'Action failed');
      }
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Incoming Collective Bulk Requests</h2>
        <p className="text-sm text-gray-500">Review aggregated village demand, lock bulk prices, and trigger fulfillment</p>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-sm text-gray-500">Loading collective requests...</div>
      ) : requests.length === 0 ? (
        <div className="card p-8 text-center text-sm text-gray-500">No collective group requests for your products yet.</div>
      ) : (
        <div className="space-y-4">
          {requests.map(order => {
            const effectivePrice = order.effectiveBulkPrice ?? order.bulkPrice;
            const totalVal = order.currentQty * effectivePrice;
            const pct = Math.min(100, Math.round((order.currentQty / order.targetQty) * 100));
            const canDecide = ['active', 'target_achieved'].includes(order.status);

            return (
              <motion.div key={order.id} className="card p-5 hover:shadow-card-hover transition-all">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-base text-gray-900">{order.productName}</h3>
                      <Badge status={order.status} label={order.status.replace('_', ' ')} />
                    </div>
                    <div className="text-sm text-gray-500 mt-0.5">{order.productVariant} · {order.title}</div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div>
                      <div className="text-xs text-gray-400">Total Bulk Value</div>
                      <div className="text-lg font-bold text-forest-600">₹{totalVal.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-400">Pooled Volume</div>
                      <div className="text-base font-semibold text-gray-800">{order.currentQty} / {order.targetQty} {order.unit}</div>
                    </div>
                  </div>
                </div>

                <div className="py-3">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>Aggregation Progress ({pct}%)</span>
                    <span>Closes: {new Date(order.deadline).toLocaleDateString()}</span>
                  </div>
                  <ProgressBar value={order.currentQty} max={order.targetQty} color={pct >= 100 ? 'forest' : 'amber'} />
                </div>

                <div className="py-3">
                  <div className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-forest-600" />
                    Participating Village Hubs ({(order.villages || []).length} Villages):
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(order.villages || []).map((v, idx) => (
                      <div key={idx} className="bg-page border border-gray-100 rounded-xl p-2.5">
                        <div className="flex items-center gap-1 text-xs font-bold text-gray-800">
                          <MapPin className="w-3 h-3 text-forest-600" /> {v.villageName}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">{v.qty} units ({v.shopkeepers} shops)</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100">
                  <div className="text-xs text-gray-500">
                    Bulk Rate: <strong className="text-forest-700">₹{effectivePrice}/{order.unit}</strong> (Retail: ₹{order.unitPrice})
                  </div>
                  {canDecide && (
                    <div className="flex gap-2">
                      <button onClick={() => handleAction(order.id, 'accept')} className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5" /> Accept & Lock Price
                      </button>
                      <button onClick={() => handleAction(order.id, 'reject')} className="btn-secondary text-xs py-2 px-3 text-red-600 border-red-200 hover:bg-red-50 flex items-center gap-1">
                        <X className="w-3.5 h-3.5" /> Decline
                      </button>
                    </div>
                  )}
                  {order.status === 'confirmed' && (
                    <button onClick={() => handleAction(order.id, 'processing')} className="btn-secondary text-xs py-2 px-4">
                      Start Processing Lot
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
