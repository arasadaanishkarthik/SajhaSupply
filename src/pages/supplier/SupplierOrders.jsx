import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { orders as seedOrders } from '../../data/orders';
import { Badge, Modal } from '../../components/common/UIComponents';
import { toast } from 'sonner';

const DEMO_SUPPLIER_ORDERS_KEY = 'sajha_demo_supplier_orders_v1';
const DEMO_PARTNERS = [
  { id: 'u3', name: 'Sunil Verma', vehicleNumber: 'UP32 AK 1234' },
  { id: 'u3b', name: 'Rajesh Yadav', vehicleNumber: 'UP32 BT 8821' },
];

function loadDemoSupplierOrders() {
  try {
    const raw = JSON.parse(localStorage.getItem(DEMO_SUPPLIER_ORDERS_KEY) || 'null');
    if (Array.isArray(raw) && raw.length > 0) return raw;
  } catch {
    // ignore
  }
  const mapped = seedOrders.map(o => ({
    ...o,
    orderNumber: o.invoiceNo || o.id,
    subtotalAmount: o.totalAmount,
    shopkeeper: { name: 'Ramesh Kumar Yadav', village: o.village || 'Rampur' },
    items: [
      {
        productId: o.productId,
        productName: o.productName,
        quantity: o.qty,
        fulfilledQuantity: o.qty,
        unit: 'units',
      },
    ],
  }));
  localStorage.setItem(DEMO_SUPPLIER_ORDERS_KEY, JSON.stringify(mapped));
  return mapped;
}

export default function SupplierOrders() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState('all');
  const [orderList, setOrderList] = useState([]);
  const [partners, setPartners] = useState([]);
  const [selectedPartner, setSelectedPartner] = useState({});
  const [partialOrder, setPartialOrder] = useState(null);
  const [partialQtyMap, setPartialQtyMap] = useState({});
  const [loading, setLoading] = useState(true);

  const loadLocal = useCallback(() => {
    setOrderList(loadDemoSupplierOrders());
    setPartners(DEMO_PARTNERS);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    if (isLocalDemoActive()) {
      loadLocal();
      setLoading(false);
      return;
    }
    try {
      const [ordersRes, partnersRes] = await Promise.all([
        apiRequest('/orders'),
        apiRequest('/deliveries/partners').catch(() => []),
      ]);
      setOrderList(Array.isArray(ordersRes) ? ordersRes : []);
      setPartners(Array.isArray(partnersRes) ? partnersRes : []);
    } catch (err) {
      if (isApiUnavailable(err)) {
        loadLocal();
      } else {
        toast.error(err.message || 'Could not load orders');
      }
    } finally {
      setLoading(false);
    }
  }, [loadLocal]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = filter === 'all' ? orderList : orderList.filter(o => o.status === filter);

  const updateDemoStatus = (id, status) => {
    const next = loadDemoSupplierOrders().map(o => (o.id === id ? { ...o, status } : o));
    localStorage.setItem(DEMO_SUPPLIER_ORDERS_KEY, JSON.stringify(next));
    setOrderList(next);
    toast.success(`Order updated to ${status}`);
  };

  const updateStatus = async (id, status, extra = {}) => {
    if (isLocalDemoActive()) {
      updateDemoStatus(id, status);
      return;
    }
    try {
      await apiRequest(`/orders/${id}/supplier-action`, {
        method: 'POST',
        body: { status, ...extra },
      });
      toast.success(`Order updated to ${status}`);
      loadData();
    } catch (err) {
      if (isApiUnavailable(err)) {
        updateDemoStatus(id, status);
      } else {
        toast.error(err.message || 'Could not update order');
      }
    }
  };

  const openPartialModal = (order) => {
    const initial = {};
    for (const item of order.items || []) {
      const pid = item.productId?.toString?.() || item.productId;
      initial[pid] = item.fulfilledQuantity || item.quantity;
    }
    setPartialQtyMap(initial);
    setPartialOrder(order);
  };

  const submitPartialFulfill = async (e) => {
    e.preventDefault();
    if (!partialOrder) return;
    await updateStatus(partialOrder.id, 'partially_fulfilled', { fulfilledQuantities: partialQtyMap });
    setPartialOrder(null);
  };

  const assignPartner = async (deliveryId, orderId) => {
    const partnerId = selectedPartner[orderId] || partners[0]?.id;
    if (!deliveryId || !partnerId) {
      toast.error('Select a delivery partner first');
      return;
    }
    try {
      await apiRequest(`/deliveries/${deliveryId}/assign`, {
        method: 'POST',
        body: { deliveryPartnerId: partnerId },
      });
      toast.success('Delivery partner assigned');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Assignment failed');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{t('orders.orderHistory')}</h2>
        <p className="text-sm text-gray-500">Accept orders, partially fulfill inventory, pack shipments, and assign verified delivery partners</p>
      </div>

      <div className="flex gap-2 overflow-x-auto scrollbar-hide">
        {['all', 'pending', 'accepted', 'partially_fulfilled', 'processing', 'dispatched', 'delivered', 'rejected'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all capitalize ${
              filter === f ? 'bg-forest-600 text-white border-forest-600' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
            }`}
          >
            {f === 'all' ? t('common.all') : f.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">{t('orders.orderNumber')}</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Items</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Destination</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Amount</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Status</th>
                <th className="text-right py-3 px-4 font-semibold text-gray-600 text-xs">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-xs text-gray-400">{t('common.loading')}</td></tr>
              ) : filtered.map(order => (
                <tr key={order.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-gray-600">{order.orderNumber}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-gray-900">{order.items?.[0]?.productName}</div>
                    <div className="text-xs text-gray-500">
                      {(order.items || []).reduce((s, i) => s + i.quantity, 0)} units · {order.orderType}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-medium text-gray-800">{order.village}</td>
                  <td className="py-3 px-4 font-bold text-gray-900">₹{order.totalAmount?.toLocaleString()}</td>
                  <td className="py-3 px-4"><Badge status={order.status} /></td>
                  <td className="py-3 px-4 text-right space-x-1.5">
                    {order.status === 'pending' && (
                      <>
                        <button onClick={() => updateStatus(order.id, 'accepted')} className="btn-primary text-xs py-1 px-2.5">{t('orders.accept')}</button>
                        <button onClick={() => openPartialModal(order)} className="btn-secondary text-xs py-1 px-2.5">{t('orders.partialFulfill')}</button>
                        <button onClick={() => updateStatus(order.id, 'rejected')} className="btn-secondary text-xs py-1 px-2.5 text-red-600">{t('orders.reject')}</button>
                      </>
                    )}
                    {(order.status === 'accepted' || order.status === 'partially_fulfilled') && (
                      <button onClick={() => updateStatus(order.id, 'processing')} className="btn-secondary text-xs py-1 px-2.5">{t('orders.pack')}</button>
                    )}
                    {order.status === 'processing' && (
                      <button onClick={() => updateStatus(order.id, 'dispatched')} className="btn-primary text-xs py-1 px-2.5">{t('orders.dispatch')}</button>
                    )}
                    {['accepted', 'processing'].includes(order.status) && order.deliveryId && partners.length > 0 && (
                      <div className="inline-flex items-center gap-1 ml-1">
                        <select
                          className="input py-1 px-2 text-xs w-32"
                          value={selectedPartner[order.id] || partners[0]?.id || ''}
                          onChange={e => setSelectedPartner(p => ({ ...p, [order.id]: e.target.value }))}
                        >
                          {partners.map(pt => <option key={pt.id} value={pt.id}>{pt.name}</option>)}
                        </select>
                        <button onClick={() => assignPartner(order.deliveryId, order.id)} className="btn-secondary text-xs py-1 px-2">{t('orders.assignPartner')}</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={!!partialOrder} onClose={() => setPartialOrder(null)} title={t('orders.partialFulfill')}>
        {partialOrder && (
          <form onSubmit={submitPartialFulfill} className="space-y-4">
            <p className="text-xs text-[#64746B]">Adjust fulfilled quantities; unfulfilled stock is automatically returned to inventory.</p>
            {(partialOrder.items || []).map((item) => {
              const pid = item.productId?.toString?.() || item.productId;
              return (
                <div key={pid} className="flex items-center justify-between gap-3 p-3 bg-page rounded-xl border border-gray-100">
                  <div className="text-xs">
                    <div className="font-bold text-[#17251F]">{item.productName}</div>
                    <div className="text-[#64746B]">Ordered: {item.quantity} {item.unit}</div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={item.quantity}
                    className="input w-24 text-xs"
                    value={partialQtyMap[pid] ?? item.quantity}
                    onChange={(e) => setPartialQtyMap((p) => ({ ...p, [pid]: Number(e.target.value) }))}
                  />
                </div>
              );
            })}
            <div className="flex gap-2">
              <button type="button" onClick={() => setPartialOrder(null)} className="btn-secondary flex-1 text-xs py-2">{t('common.cancel')}</button>
              <button type="submit" className="btn-primary flex-1 text-xs py-2">{t('common.confirm')}</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
