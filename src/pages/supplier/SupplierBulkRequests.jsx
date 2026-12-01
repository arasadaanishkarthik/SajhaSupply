import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Check, X, Users, MapPin, FileText } from 'lucide-react';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { groupOrders as seedGroupOrders } from '../../data/groupOrders';
import { Badge, Modal, ProgressBar } from '../../components/common/UIComponents';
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
  const { t } = useTranslation();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quoteTarget, setQuoteTarget] = useState(null);
  const [quoteForm, setQuoteForm] = useState({ finalPrice: '', confirmedStock: '', note: '' });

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
        <h2 className="text-xl font-bold text-gray-900">{t('supplier.bulkRequestsTitle', 'Incoming Collective Bulk Requests')}</h2>
        <p className="text-sm text-gray-500">{t('supplier.bulkRequestsSub', 'Review aggregated village demand, lock bulk prices, and trigger fulfillment')}</p>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-sm text-gray-500">{t('supplier.loadingBulkRequests', 'Loading collective requests...')}</div>
      ) : requests.length === 0 ? (
        <div className="card p-8 text-center text-sm text-gray-500">{t('supplier.noBulkRequests', 'No collective group requests for your products yet.')}</div>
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
                  {Array.isArray(order.participants) && order.participants.length > 0 && (
                    <div className="mt-3 pt-2 border-t border-gray-100">
                      <div className="text-[11px] font-semibold text-gray-500 mb-1.5">Participating Shopkeepers:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {order.participants.map((p, pi) => (
                          <span key={pi} className="text-[11px] bg-white border border-gray-200 rounded-lg px-2 py-1 text-gray-700">
                            {p.shopName || p.shopkeeperName} ({p.village}) · <strong>{p.quantity} {order.unit}</strong>
                            {order.status === 'quoted' ? ` · ${p.approvalStatus || 'pending'}` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100">
                  <div className="text-xs text-gray-500">
                    Bulk Rate: <strong className="text-forest-700">₹{effectivePrice}/{order.unit}</strong> (Retail: ₹{order.unitPrice})
                  </div>
                  {canDecide && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          setQuoteTarget(order);
                          setQuoteForm({
                            finalPrice: effectivePrice,
                            confirmedStock: Math.max(order.currentQty || 0, order.targetQty || 0),
                            note: 'Confirmed stock & bulk tier pricing for collective order.',
                          });
                        }}
                        className="btn-secondary text-xs py-2 px-3.5 flex items-center gap-1.5 border-forest-200 text-forest-700"
                      >
                        <FileText className="w-3.5 h-3.5" /> Send Quotation
                      </button>
                      <button onClick={() => handleAction(order.id, 'accept')} className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5" /> Accept & Lock Price
                      </button>
                      <button onClick={() => handleAction(order.id, 'reject')} className="btn-secondary text-xs py-2 px-3 text-red-600 border-red-200 hover:bg-red-50 flex items-center gap-1">
                        <X className="w-3.5 h-3.5" /> Decline
                      </button>
                    </div>
                  )}
                  {order.status === 'quoted' && (
                    <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200">
                      Quotation Sent (₹{order.quotation?.unitPrice ?? effectivePrice}/{order.unit}) — Awaiting Shopkeeper Approval
                    </span>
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

      <Modal isOpen={!!quoteTarget} onClose={() => setQuoteTarget(null)} title={`Send Quotation: ${quoteTarget?.productName || ''}`}>
        {quoteTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const applyDemo = () => {
                const updated = getDemoGroups().map((g) =>
                  g.id === quoteTarget.id
                    ? {
                        ...g,
                        status: 'quoted',
                        bulkPrice: Number(quoteForm.finalPrice),
                        lockedBulkPrice: Number(quoteForm.finalPrice),
                        quotation: {
                          unitPrice: Number(quoteForm.finalPrice),
                          confirmedStock: Number(quoteForm.confirmedStock),
                          note: quoteForm.note,
                        },
                      }
                    : g
                );
                localStorage.setItem(DEMO_GROUPS_KEY, JSON.stringify(updated));
                toast.success('Quotation sent to participating shopkeepers!');
                setQuoteTarget(null);
                loadLocal();
              };
              if (isLocalDemoActive()) {
                applyDemo();
                return;
              }
              try {
                await apiRequest(`/group-orders/${quoteTarget.id}/quote`, {
                  method: 'POST',
                  body: {
                    finalPrice: Number(quoteForm.finalPrice),
                    confirmedStock: Number(quoteForm.confirmedStock),
                    note: quoteForm.note,
                  },
                });
                toast.success('Quotation sent to participating shopkeepers!');
                setQuoteTarget(null);
                loadRequests();
              } catch (err) {
                if (isApiUnavailable(err)) applyDemo();
                else toast.error(err.message || 'Could not submit quotation');
              }
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Final Bulk Price (₹/{quoteTarget.unit})</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  className="input"
                  value={quoteForm.finalPrice}
                  onChange={(e) => setQuoteForm((f) => ({ ...f, finalPrice: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="label">Confirmed Stock ({quoteTarget.unit})</label>
                <input
                  type="number"
                  min={quoteTarget.currentQty || 1}
                  className="input"
                  value={quoteForm.confirmedStock}
                  onChange={(e) => setQuoteForm((f) => ({ ...f, confirmedStock: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div>
              <label className="label">Quotation Note</label>
              <textarea
                className="input h-20 resize-none text-xs"
                value={quoteForm.note}
                onChange={(e) => setQuoteForm((f) => ({ ...f, note: e.target.value }))}
              />
            </div>
            <div className="flex gap-2.5">
              <button type="button" onClick={() => setQuoteTarget(null)} className="btn-secondary flex-1 py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-primary flex-1 py-2 text-xs">Send Quotation</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
