import { useEffect, useState } from 'react';
import { CreditCard, TrendingDown, Clock, CheckCircle2, Download, MessageSquarePlus } from 'lucide-react';
import { apiRequest, getApiBase, getAuthToken } from '../../lib/api';
import { Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';

export default function SKPayments() {
  const [orders, setOrders] = useState([]);
  const [disputeSubject, setDisputeSubject] = useState('');
  const [disputeDesc, setDisputeDesc] = useState('');

  useEffect(() => {
    apiRequest('/orders').then(data => setOrders(Array.isArray(data) ? data : [])).catch(() => setOrders([]));
  }, []);

  const totalSpent = orders.filter(o => !['rejected', 'cancelled'].includes(o.status)).reduce((s, o) => s + (o.totalAmount || 0), 0);
  const totalSavings = orders.filter(o => !['rejected', 'cancelled'].includes(o.status)).reduce((s, o) => s + (o.totalSavings || 0), 0);
  const pendingAmount = orders.filter(o => o.paymentStatus === 'pending' && !['rejected', 'cancelled'].includes(o.status)).reduce((s, o) => s + (o.totalAmount || 0), 0);

  const downloadInvoice = async (order) => {
    try {
      const token = await getAuthToken();
      if (!token) {
        toast.info('Invoice download requires a live Supabase session.');
        return;
      }
      const res = await fetch(`${getApiBase()}/orders/${order.id}/invoice?format=html`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Invoice not available');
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

  const submitDispute = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/notifications/disputes', {
        method: 'POST',
        body: { subject: disputeSubject, description: disputeDesc },
      });
      toast.success('Support / dispute ticket submitted to Admin');
      setDisputeSubject('');
      setDisputeDesc('');
    } catch (err) {
      toast.error(err.message || 'Could not submit dispute');
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-card p-6 border border-white/80">
        <span className="badge bg-forest-100/80 text-forest-800 border border-forest-200 mb-1.5">
          Transparent Ledger
        </span>
        <h2 className="text-2xl font-extrabold text-[#17251F] tracking-tight">Payments, Invoices & Support</h2>
        <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
          Track wholesale spend, collective savings unlocked, and download order invoices
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Purchases', value: `₹${totalSpent.toLocaleString()}`, icon: CreditCard, color: 'text-[#17251F]' },
          { label: 'Savings Unlocked', value: `₹${totalSavings.toLocaleString()}`, icon: TrendingDown, color: 'text-forest-700' },
          { label: 'Pending Payment', value: `₹${pendingAmount.toLocaleString()}`, icon: Clock, color: 'text-amber-600' },
          { label: 'Total Orders', value: orders.length, icon: CheckCircle2, color: 'text-blue-600' },
        ].map((s, i) => (
          <div key={i} className="glass-card p-5 border border-white/80">
            <s.icon className={`w-5 h-5 ${s.color} mb-2`} />
            <div className={`text-xl font-extrabold tracking-tight ${s.color}`}>{s.value}</div>
            <div className="text-xs text-[#64746B] mt-1 font-medium">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="glass-card p-6 border border-white/80 space-y-4">
        <h3 className="font-bold text-sm text-[#17251F]">Order Invoices & Ledger</h3>
        <div className="space-y-3">
          {orders.map(order => (
            <div key={order.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white/50 rounded-xl border border-white/70">
              <div>
                <div className="font-bold text-xs sm:text-sm text-[#17251F]">
                  {order.invoiceNo || order.orderNumber} · {order.items?.[0]?.productName || 'Order'}
                </div>
                <div className="text-[11px] text-[#64746B] mt-0.5">
                  {order.orderType} · {new Date(order.createdAt).toLocaleDateString()} · Payment: {order.paymentStatus}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="font-extrabold text-sm text-[#17251F]">₹{order.totalAmount?.toLocaleString()}</div>
                  {order.totalSavings > 0 && <div className="text-[11px] font-bold text-forest-700">Saved ₹{order.totalSavings.toLocaleString()}</div>}
                </div>
                <Badge status={order.status} />
                <button onClick={() => downloadInvoice(order)} className="btn-secondary text-xs py-1.5 px-2.5 flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" /> Invoice
                </button>
              </div>
            </div>
          ))}
          {orders.length === 0 && <p className="text-xs text-[#64746B]">No orders recorded yet.</p>}
        </div>
      </div>

      <div className="glass-card p-6 border border-white/80">
        <h3 className="font-bold text-sm text-[#17251F] mb-3 flex items-center gap-2">
          <MessageSquarePlus className="w-4 h-4 text-forest-600" /> Raise Order Complaint / Dispute
        </h3>
        <form onSubmit={submitDispute} className="space-y-3">
          <input
            className="input text-xs"
            placeholder="Subject (e.g. Damaged units or short delivery)"
            value={disputeSubject}
            onChange={e => setDisputeSubject(e.target.value)}
            required
          />
          <textarea
            className="input h-20 resize-none text-xs"
            placeholder="Describe the issue for admin review..."
            value={disputeDesc}
            onChange={e => setDisputeDesc(e.target.value)}
            required
          />
          <button type="submit" className="btn-primary text-xs py-2 px-4">Submit Dispute</button>
        </form>
      </div>
    </div>
  );
}
