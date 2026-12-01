import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Package, Truck, CheckCircle, Clock, MapPin, Download, XCircle } from 'lucide-react';
import { apiRequest, getApiBase, getAuthToken, isApiUnavailable, isLocalDemoActive, resolveMediaUrl } from '../../lib/api';
import { orders as demoOrders } from '../../data/orders';
import { deliveries as demoDeliveries } from '../../data/deliveries';
import { Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';

const timelineIcons = {
  pending_assignment: Clock,
  assigned: Clock,
  accepted: Package,
  picked_up: Package,
  in_transit: Truck,
  delivered: CheckCircle,
};

export default function SKTracking() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadFallback = useCallback(() => {
    const mapped = demoOrders.map((o) => ({
      ...o,
      orderNumber: o.invoiceNo || o.id,
      items: [{ productName: o.productName, quantity: o.qty, unit: 'units' }],
    }));
    setOrders(mapped);
    setDeliveries(demoDeliveries);
    setSelectedOrder((prev) => mapped.find((o) => o.id === prev?.id) || mapped[0] || null);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    if (isLocalDemoActive()) {
      loadFallback();
      setLoading(false);
      return;
    }
    try {
      const [ordData, delData] = await Promise.all([
        apiRequest('/orders'),
        apiRequest('/deliveries'),
      ]);
      const ordList = Array.isArray(ordData) ? ordData : [];
      setOrders(ordList);
      setDeliveries(Array.isArray(delData) ? delData : []);
      setSelectedOrder((prev) => ordList.find((o) => o.id === prev?.id) || ordList[0] || null);
    } catch (err) {
      if (isApiUnavailable(err)) {
        loadFallback();
      } else {
        toast.error(err.message || 'Could not load orders');
      }
    } finally {
      setLoading(false);
    }
  }, [loadFallback]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const delivery = deliveries.find((d) => d.id === selectedOrder?.deliveryId?.toString() || d._id === selectedOrder?.deliveryId?.toString());

  const handleCancelOrder = async (orderId) => {
    try {
      await apiRequest(`/orders/${orderId}/cancel`, { method: 'POST', body: { reason: 'Cancelled by shopkeeper' } });
      toast.success('Order cancelled');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Cannot cancel order');
    }
  };

  const handleDownloadInvoice = async (order) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        toast.info('Invoice download requires a live Supabase session.');
        return;
      }
      const res = await fetch(`${getApiBase()}/orders/${order.id}/invoice?format=html`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Invoice unavailable');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${order.invoiceNo || order.orderNumber}.html`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err.message || 'Could not download invoice');
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/80">
        <div>
          <span className="badge bg-forest-100/80 text-forest-800 border border-forest-200 mb-1.5">
            Logistics & Order Pipeline
          </span>
          <h2 className="text-2xl font-extrabold text-[#17251F] tracking-tight">Orders, Invoices & Tracking</h2>
          <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
            Monitor individual and collective orders, download invoices, and verify delivery proof
          </p>
        </div>
      </div>

      {loading ? (
        <div className="glass-card p-8 text-center text-sm text-[#64746B]">Loading order history...</div>
      ) : orders.length === 0 ? (
        <div className="glass-card p-8 text-center text-sm text-[#64746B]">
          No orders placed yet. Add items from the catalog or join a collective group order!
        </div>
      ) : (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2 space-y-3">
            {orders.map(order => {
              const firstItem = order.items?.[0];
              const totalUnits = (order.items || []).reduce((s, i) => s + i.quantity, 0);
              return (
                <button
                  key={order.id}
                  onClick={() => setSelectedOrder(order)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all ${
                    selectedOrder?.id === order.id
                      ? 'glass-card border-forest-600 ring-2 ring-forest-500/20 shadow-md bg-white/90'
                      : 'glass-card-subtle hover:bg-white/70'
                  }`}
                >
                  <div className="flex justify-between items-start mb-1">
                    <div>
                      <div className="font-bold text-xs sm:text-sm text-[#17251F]">
                        {firstItem?.productName || order.orderNumber}
                        {order.items?.length > 1 ? ` +${order.items.length - 1} more` : ''}
                      </div>
                      <div className="text-[11px] text-[#64746B] mt-0.5">{order.orderNumber} · Qty: {totalUnits}</div>
                    </div>
                    <Badge status={order.status} label={order.status.replace('_', ' ')} />
                  </div>
                  <div className="mt-2 pt-2 border-t border-gray-100/60 flex justify-between text-xs">
                    <span className="font-extrabold text-[#17251F]">₹{order.totalAmount?.toLocaleString()}</span>
                    {order.totalSavings > 0 && <span className="text-forest-700 font-bold">Saved ₹{order.totalSavings.toLocaleString()}</span>}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-3">
            {selectedOrder && (
              <motion.div
                key={selectedOrder.id}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                className="glass-card p-6 border border-white/80 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-gray-100/80">
                  <div>
                    <h3 className="font-extrabold text-base text-[#17251F]">
                      {selectedOrder.items?.[0]?.productName || selectedOrder.orderNumber}
                    </h3>
                    <div className="text-xs text-[#64746B] mt-0.5">
                      Order: <span className="font-mono text-[#17251F] font-semibold">{selectedOrder.orderNumber}</span> · {selectedOrder.orderType === 'collective' ? '🤝 Collective Order' : '👤 Individual Order'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDownloadInvoice(selectedOrder)}
                      className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Invoice
                    </button>
                    {['pending', 'accepted'].includes(selectedOrder.status) && (
                      <button
                        onClick={() => handleCancelOrder(selectedOrder.id)}
                        className="btn-secondary text-xs py-1.5 px-3 text-red-600 border-red-200 hover:bg-red-50 flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-white/60 p-3 rounded-xl border border-white/80">
                    <div className="text-[#64746B]">Supplier</div>
                    <div className="font-bold text-[#17251F] mt-0.5">{selectedOrder.supplierName}</div>
                  </div>
                  <div className="bg-white/60 p-3 rounded-xl border border-white/80">
                    <div className="text-[#64746B]">Total Amount (incl. ₹{selectedOrder.deliveryCharge || 0} delivery)</div>
                    <div className="font-extrabold text-forest-700 mt-0.5">₹{selectedOrder.totalAmount?.toLocaleString()}</div>
                  </div>
                  <div className="bg-white/60 p-3 rounded-xl border border-white/80">
                    <div className="text-[#64746B]">Invoice Number</div>
                    <div className="font-semibold text-[#17251F] mt-0.5">{selectedOrder.invoiceNo || '—'}</div>
                  </div>
                  <div className="bg-white/60 p-3 rounded-xl border border-white/80">
                    <div className="text-[#64746B]">Delivery Mode</div>
                    <div className="font-bold text-[#17251F] mt-0.5 capitalize">{(selectedOrder.deliveryMode || 'individual').replace('_', ' ')}</div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#64746B]">Line Items</div>
                  {(selectedOrder.items || []).map((item, idx) => (
                    <div key={idx} className="flex justify-between text-xs p-2.5 bg-white/60 rounded-xl border border-white/80">
                      <span><strong>{item.productName}</strong> ({item.quantity} {item.unit})</span>
                      <span className="font-bold text-[#17251F]">₹{item.lineTotal?.toLocaleString()}</span>
                    </div>
                  ))}
                </div>

                {delivery && (
                  <>
                    <div className="pt-2">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-[#64746B] mb-3">Delivery Milestones</h4>
                      <div className="relative pl-6 space-y-3">
                        <div className="absolute left-2.5 top-2 bottom-2 w-0.5 bg-gray-200" />
                        {(delivery.timeline || []).map((step, i) => {
                          const Icon = timelineIcons[step.status] || Clock;
                          return (
                            <div key={i} className="flex items-start gap-3 relative">
                              <div className="absolute -left-6 w-5 h-5 rounded-full flex items-center justify-center bg-forest-600 text-white shadow-xs">
                                <Icon className="w-3 h-3" />
                              </div>
                              <div>
                                <div className="text-xs font-bold text-[#17251F]">{step.label}</div>
                                <div className="text-[11px] text-[#64746B]">
                                  {step.note ? `${step.note} · ` : ''}{new Date(step.timestamp).toLocaleString()}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-4 bg-white/60 rounded-xl border border-white/80 text-xs space-y-2">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-gray-400 mt-0.5" />
                        <div><span className="text-[#64746B]">Pickup:</span> <strong>{delivery.pickupLocation}</strong></div>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-forest-600 mt-0.5" />
                        <div><span className="text-[#64746B]">Drop Hub:</span> <strong className="text-forest-900">{delivery.dropLocation}</strong></div>
                      </div>
                      {delivery.proofOfDelivery?.confirmedAt && (
                        <div className="pt-2 border-t border-gray-100 text-forest-800">
                          ✓ Confirmed by <strong>{delivery.proofOfDelivery.recipientName}</strong>
                          {delivery.proofOfDelivery.photoUrl && (
                            <div className="mt-2">
                              <img src={resolveMediaUrl(delivery.proofOfDelivery.photoUrl)} alt="Delivery proof" className="h-24 rounded-lg border object-cover" />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </motion.div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
