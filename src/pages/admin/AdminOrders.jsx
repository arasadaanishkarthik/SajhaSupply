import { useCallback, useEffect, useState } from 'react';
import { Search, Download } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';

export default function AdminOrders() {
  const [filter, setFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ordRes, dispRes] = await Promise.all([
        apiRequest('/admin/orders'),
        apiRequest('/admin/disputes'),
      ]);
      setOrders(Array.isArray(ordRes) ? ordRes : []);
      setDisputes(Array.isArray(dispRes) ? dispRes : []);
    } catch (err) {
      toast.error(err.message || 'Could not load admin orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filtered = orders
    .filter(o => filter === 'all' || o.status === filter)
    .filter(o => typeFilter === 'all' || o.orderType === typeFilter)
    .filter(o =>
      (o.orderNumber || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.village || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.items?.[0]?.productName || '').toLowerCase().includes(search.toLowerCase()),
    );

  const exportCsv = () => {
    const header = 'OrderNumber,Type,Village,Supplier,TotalAmount,Savings,Status\n';
    const rows = filtered
      .map(o => `${o.orderNumber},${o.orderType},"${o.village}","${o.supplierName}",${o.totalAmount},${o.totalSavings},${o.status}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sajhasupply-orders-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const resolveDispute = async (id, status) => {
    try {
      await apiRequest(`/admin/disputes/${id}`, {
        method: 'PATCH',
        body: { status, resolutionNote: `Marked ${status} by administrator` },
      });
      toast.success(`Dispute marked ${status}`);
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not update dispute');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Platform Order & Dispute Monitoring</h2>
          <p className="text-sm text-gray-500">Monitor collective and individual orders and resolve platform disputes</p>
        </div>
        <button onClick={exportCsv} className="btn-secondary text-xs flex items-center gap-1.5 self-start">
          <Download className="w-3.5 h-3.5" /> Export Orders CSV
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            className="input pl-10"
            placeholder="Search by order number, product, or village..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        </div>
        <select className="input sm:w-44" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
          <option value="all">All Order Types</option>
          <option value="collective">Collective Only</option>
          <option value="individual">Individual Only</option>
        </select>
        <select className="input sm:w-40" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="processing">Processing</option>
          <option value="dispatched">Dispatched</option>
          <option value="delivered">Delivered</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Order</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Product</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Village</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Supplier</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Amount</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Type</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={7} className="py-8 text-center text-xs text-gray-400">Loading orders...</td></tr>
              ) : filtered.map(o => (
                <tr key={o.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-gray-600">{o.orderNumber}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-gray-900">{o.items?.[0]?.productName || 'Order'}</div>
                    <div className="text-xs text-gray-500">{(o.items || []).reduce((s, i) => s + i.quantity, 0)} units</div>
                  </td>
                  <td className="py-3 px-4 font-medium text-gray-800">{o.village}</td>
                  <td className="py-3 px-4 text-gray-600 text-xs">{o.supplierName}</td>
                  <td className="py-3 px-4 font-bold text-gray-900">₹{o.totalAmount?.toLocaleString()}</td>
                  <td className="py-3 px-4"><Badge status={o.orderType} /></td>
                  <td className="py-3 px-4"><Badge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {disputes.length > 0 && (
        <div className="card p-5 space-y-3">
          <h3 className="font-bold text-gray-900">Complaints & Disputes</h3>
          {disputes.map(d => (
            <div key={d.id} className="p-3 bg-page rounded-xl border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-sm text-gray-900">{d.subject}</div>
                <div className="text-xs text-gray-500">{d.userName} ({d.userRole}) — {d.description}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge status={d.status} />
                {d.status === 'open' && (
                  <button onClick={() => resolveDispute(d.id, 'resolved')} className="btn-primary text-xs py-1 px-3">
                    Resolve
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
