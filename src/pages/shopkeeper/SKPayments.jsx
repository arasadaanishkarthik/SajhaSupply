import { useCallback, useEffect, useState } from 'react';
import { CreditCard, TrendingDown, Clock, CheckCircle2, Download, MessageSquarePlus, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiRequest, getApiBase, getAuthToken, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { orders as seedOrders } from '../../data/orders';
import { Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';

export default function SKPayments() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [paymentConfig, setPaymentConfig] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [disputeSubject, setDisputeSubject] = useState('');
  const [disputeDesc, setDisputeDesc] = useState('');

  const loadData = useCallback(async () => {
    const loadLocal = () => {
      const demoOrders = seedOrders.map((o) => ({
        ...o,
        orderNumber: o.orderNumber || o.id.toUpperCase(),
        totalAmount: o.totalAmount ?? o.totalCost ?? 0,
        totalSavings: o.totalSavings ?? o.savings ?? 0,
        paymentStatus: o.paymentStatus || (o.status === 'delivered' ? 'paid' : 'pending'),
      }));
      setOrders(demoOrders);
      setDisputes([]);
      setPaymentConfig(null);
    };
    if (isLocalDemoActive()) {
      loadLocal();
      return;
    }
    try {
      const [ordRes, dispRes, cfgRes] = await Promise.all([
        apiRequest('/orders'),
        apiRequest('/disputes').catch(() => []),
        apiRequest('/payments/config').catch(() => null),
      ]);
      setOrders(Array.isArray(ordRes) ? ordRes : []);
      setDisputes(Array.isArray(dispRes) ? dispRes : []);
      setPaymentConfig(cfgRes);
    } catch (err) {
      if (isApiUnavailable(err)) {
        loadLocal();
      } else {
        setOrders([]);
      }
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
      await apiRequest('/disputes', {
        method: 'POST',
        body: {
          subject: disputeSubject,
          description: disputeDesc,
          ...(selectedOrderId ? { orderId: selectedOrderId } : {}),
        },
      });
      toast.success('Support / dispute ticket submitted to Admin');
      setDisputeSubject('');
      setDisputeDesc('');
      setSelectedOrderId('');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Could not submit dispute');
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-card p-6 border border-white/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="badge bg-forest-100/80 text-forest-800 border border-forest-200 mb-1.5">
            Transparent Ledger
          </span>
          <h2 className="text-2xl font-extrabold text-[#17251F] tracking-tight">{t('orders.paymentStatus')}, {t('orders.downloadInvoice')} &amp; Support</h2>
          <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
            Track wholesale spend, collective savings unlocked, and download order invoices
          </p>
        </div>
        {paymentConfig && (
          <span className={`badge border ${paymentConfig.configured ? 'bg-green-50 text-green-800 border-green-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
            {paymentConfig.configured ? 'Online Gateway Active' : 'Cash / Hub Settlement Active'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Purchases', value: `₹${totalSpent.toLocaleString()}`, icon: CreditCard, color: 'text-[#17251F]' },
          { label: t('cart.wholesaleSavings'), value: `₹${totalSavings.toLocaleString()}`, icon: TrendingDown, color: 'text-forest-700' },
          { label: t('orders.statusPending'), value: `₹${pendingAmount.toLocaleString()}`, icon: Clock, color: 'text-amber-600' },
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
        <h3 className="font-bold text-sm text-[#17251F]">{t('orders.orderHistory')} &amp; Invoices</h3>
        <div className="space-y-3">
          {orders.map(order => (
            <div key={order.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white/50 rounded-xl border border-white/70">
              <div>
                <div className="font-bold text-xs sm:text-sm text-[#17251F]">
                  {order.invoiceNo || order.orderNumber} · {order.items?.[0]?.productName || 'Order'}
                </div>
                <div className="text-[11px] text-[#64746B] mt-0.5">
                  {order.orderType} · {new Date(order.createdAt).toLocaleDateString()} · {t('orders.paymentStatus')}: {order.paymentStatus}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="font-extrabold text-sm text-[#17251F]">₹{order.totalAmount?.toLocaleString()}</div>
                  {order.totalSavings > 0 && <div className="text-[11px] font-bold text-forest-700">{t('marketplace.savePerUnit')} ₹{order.totalSavings.toLocaleString()}</div>}
                </div>
                <Badge status={order.status} />
                <button onClick={() => downloadInvoice(order)} className="btn-secondary text-xs py-1.5 px-2.5 flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" /> {t('orders.downloadInvoice')}
                </button>
              </div>
            </div>
          ))}
          {orders.length === 0 && <p className="text-xs text-[#64746B]">{t('common.noData')}</p>}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="glass-card p-6 border border-white/80">
          <h3 className="font-bold text-sm text-[#17251F] mb-3 flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-forest-600" /> {t('orders.raiseDispute')}
          </h3>
          <form onSubmit={submitDispute} className="space-y-3">
            <select
              className="input text-xs"
              value={selectedOrderId}
              onChange={e => setSelectedOrderId(e.target.value)}
            >
              <option value="">General Support / No Specific Order</option>
              {orders.map(o => (
                <option key={o.id} value={o.id}>{o.orderNumber} — ₹{o.totalAmount?.toLocaleString()}</option>
              ))}
            </select>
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
            <button type="submit" className="btn-primary text-xs py-2 px-4">{t('common.submit')}</button>
          </form>
        </div>

        <div className="glass-card p-6 border border-white/80 space-y-3">
          <h3 className="font-bold text-sm text-[#17251F] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600" /> My Support &amp; Dispute Tickets
          </h3>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {disputes.map(d => (
              <div key={d.id} className="p-3 bg-white/60 rounded-xl border border-gray-100 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#17251F]">{d.subject}</span>
                  <Badge status={d.status} />
                </div>
                <p className="text-[#64746B]">{d.description}</p>
                {d.resolutionNote && (
                  <p className="text-forest-700 font-semibold">Admin: {d.resolutionNote}</p>
                )}
              </div>
            ))}
            {disputes.length === 0 && <p className="text-xs text-[#64746B]">{t('common.noData')}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
