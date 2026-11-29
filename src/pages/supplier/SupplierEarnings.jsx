import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { TrendingUp, DollarSign, Download, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { dashboardStats } from '../../data/aiInsights';
import { toast } from 'sonner';

const BAR_COLORS = ['#78B683', '#53A263', '#2F7655', '#246A4D', '#174C38', '#F4B860'];

export default function SupplierEarnings() {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingDemo, setUsingDemo] = useState(() => Boolean(currentUser?.isLocalDemo || isLocalDemoActive()));

  useEffect(() => {
    if (currentUser?.isLocalDemo || isLocalDemoActive()) {
      setUsingDemo(true);
      setLoading(false);
      return;
    }
    apiRequest('/orders')
      .then((res) => {
        setOrders(Array.isArray(res) ? res : []);
        setUsingDemo(false);
      })
      .catch((err) => {
        setOrders([]);
        if (isApiUnavailable(err)) setUsingDemo(true);
      })
      .finally(() => setLoading(false));
  }, [currentUser]);

  const metrics = useMemo(() => {
    if (usingDemo) {
      return {
        monthly: dashboardStats.supplier.revenueByMonth,
        totalSales: 4820000,
        thisMonth: 985000,
        avgOrder: 48500,
        pendingAmount: 145000,
        ledger: [],
      };
    }

    const valid = orders.filter((o) => !['rejected', 'cancelled'].includes(o.status));
    const totalSales = valid.reduce((sum, o) => sum + (o.subtotalAmount || o.totalAmount || 0), 0);
    const nowMonth = new Date().getMonth();
    const nowYear = new Date().getFullYear();
    const thisMonth = valid
      .filter((o) => {
        const dt = new Date(o.createdAt);
        return dt.getMonth() === nowMonth && dt.getFullYear() === nowYear;
      })
      .reduce((sum, o) => sum + (o.subtotalAmount || o.totalAmount || 0), 0);
    const pendingAmount = valid
      .filter((o) => o.paymentStatus === 'pending')
      .reduce((sum, o) => sum + (o.subtotalAmount || o.totalAmount || 0), 0);
    const avgOrder = valid.length ? Math.round(totalSales / valid.length) : 0;

    const monthMap = new Map();
    for (const o of valid) {
      const label = new Date(o.createdAt || Date.now()).toLocaleString('en-US', { month: 'short' });
      const prev = monthMap.get(label) || { month: label, revenue: 0 };
      prev.revenue += o.subtotalAmount || o.totalAmount || 0;
      monthMap.set(label, prev);
    }

    return {
      monthly: [...monthMap.values()],
      totalSales,
      thisMonth,
      avgOrder,
      pendingAmount,
      ledger: valid.slice(0, 12),
    };
  }, [orders, currentUser]);

  const exportCsv = () => {
    const header = 'OrderNumber,Type,Village,Subtotal,Status,PaymentStatus,CreatedAt\n';
    const rows = metrics.ledger
      .map((o) => `${o.orderNumber},${o.orderType},"${o.village}",${o.subtotalAmount},${o.status},${o.paymentStatus},${o.createdAt}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sajhasupply-supplier-statement.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Supplier statement CSV exported');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Supplier Earnings &amp; Settlements</h2>
          <p className="text-sm text-gray-500">Live wholesale order revenues, settlement status, and CSV financial export</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={exportCsv}
          className="btn-secondary flex items-center gap-2 self-start text-xs"
        >
          <Download className="w-3.5 h-3.5" /> Export Statements CSV
        </motion.button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Current Month Revenue', val: `₹${metrics.thisMonth.toLocaleString()}`, icon: DollarSign, color: 'text-forest-600' },
          { label: 'Cumulative Gross Sales', val: `₹${metrics.totalSales.toLocaleString()}`, icon: TrendingUp, color: 'text-gray-900' },
          { label: 'Average Order Value', val: `₹${metrics.avgOrder.toLocaleString()}`, icon: ArrowUpRight, color: 'text-blue-600' },
          { label: 'Pending Settlement', val: `₹${metrics.pendingAmount.toLocaleString()}`, icon: CheckCircle2, color: 'text-amber-600' },
        ].map((item, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.07 }}
            className="card p-4"
          >
            <item.icon className={`w-5 h-5 ${item.color} mb-2`} />
            <div className={`text-xl font-extrabold ${item.color}`}>{loading ? '—' : item.val}</div>
            <div className="text-xs text-gray-500 mt-1">{item.label}</div>
          </motion.div>
        ))}
      </div>

      <div className="card p-5">
        <h3 className="font-bold text-gray-900 mb-4">Monthly Revenue Comparison</h3>
        {metrics.monthly.length === 0 ? (
          <p className="text-xs text-gray-500 py-8 text-center">{t('common.noData')}</p>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={metrics.monthly} barSize={32}>
              <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ background: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid #d9e8dd', fontSize: '12px' }}
                formatter={v => [`₹${v.toLocaleString()}`, 'Sales']}
              />
              <Bar dataKey="revenue" radius={[10, 10, 4, 4]}>
                {metrics.monthly.map((_, idx) => (
                  <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card p-5">
        <h3 className="font-bold text-gray-900 mb-4">Order Settlement Ledger</h3>
        <div className="space-y-3">
          {metrics.ledger.map((o) => (
            <div
              key={o.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-page border border-gray-100 rounded-xl"
            >
              <div>
                <div className="font-semibold text-sm text-gray-900">{o.orderNumber} · {o.village}</div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {o.orderType} · Status: {o.status} · Date: {new Date(o.createdAt).toLocaleDateString()}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-base font-extrabold text-forest-700">₹{(o.subtotalAmount || o.totalAmount || 0).toLocaleString()}</div>
                <span className={`badge ${o.paymentStatus === 'paid' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-800'}`}>
                  {o.paymentStatus}
                </span>
              </div>
            </div>
          ))}
          {!loading && metrics.ledger.length === 0 && (
            <p className="text-xs text-gray-500">{t('common.noData')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
