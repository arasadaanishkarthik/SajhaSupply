import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';

export default function SupplierOrders() {
  const [filter, setFilter] = useState('all');
  const [orderList, setOrderList] = useState([]);
  const [partners, setPartners] = useState([]);
  const [selectedPartner, setSelectedPartner] = useState({});
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ordersRes, partnersRes] = await Promise.all([
        apiRequest('/orders'),
        apiRequest('/deliveries/partners').catch(() => []),
      ]);
      setOrderList(Array.isArray(ordersRes) ? ordersRes : []);
      setPartners(Array.isArray(partnersRes) ? partnersRes : []);
    } catch (err) {
      toast.error(err.message || 'Could not load orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = filter === 'all' ? orderList : orderList.filter(o => o.status === filter);

  const updateStatus = async (id, status) => {
    try {
      await apiRequest(`/orders/${id}/supplier-action`, {
        method: 'POST',
        body: { status },
      });
      toast.success(`Order updated to ${status}`);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Could not update order');
    }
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
        <h2 className="text-xl font-bold text-gray-900">Supplier Order Fulfillment</h2>
        <p className="text-sm text-gray-500">Accept orders, pack shipments, and assign verified delivery partners</p>
      </div>

      <div className="flex gap-2 overflow-x-auto scrollbar-hide">
        {['all', 'pending', 'accepted', 'processing', 'dispatched', 'delivered', 'rejected'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all capitalize ${
              filter === f ? 'bg-forest-600 text-white border-forest-600' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
            }`}
          >
            {f === 'all' ? 'All Orders' : f}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Order</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Items</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Destination</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Amount</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Status</th>
                <th className="text-right py-3 px-4 font-semibold text-gray-600 text-xs">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-xs text-gray-400">Loading orders...</td></tr>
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
                        <button onClick={() => updateStatus(order.id, 'accepted')} className="btn-primary text-xs py-1 px-2.5">Accept</button>
                        <button onClick={() => updateStatus(order.id, 'rejected')} className="btn-secondary text-xs py-1 px-2.5 text-red-600">Reject</button>
                      </>
                    )}
                    {order.status === 'accepted' && (
                      <button onClick={() => updateStatus(order.id, 'processing')} className="btn-secondary text-xs py-1 px-2.5">Pack</button>
                    )}
                    {order.status === 'processing' && (
                      <button onClick={() => updateStatus(order.id, 'dispatched')} className="btn-primary text-xs py-1 px-2.5">Dispatch</button>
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
                        <button onClick={() => assignPartner(order.deliveryId, order.id)} className="btn-secondary text-xs py-1 px-2">Assign</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
