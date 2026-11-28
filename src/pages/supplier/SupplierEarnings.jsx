import { motion } from 'framer-motion';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { TrendingUp, DollarSign, Download, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { dashboardStats } from '../../data/aiInsights';
import { toast } from 'sonner';

const BAR_COLORS = ['#78B683', '#53A263', '#2F7655', '#246A4D', '#174C38', '#F4B860'];

export default function SupplierEarnings() {
  const stats = dashboardStats.supplier;

  const payouts = [
    { id: 'PAY-8921', date: '2024-11-20', amount: 420000, status: 'Settled', method: 'HDFC Direct Bank Transfer', ref: 'CMS77891230' },
    { id: 'PAY-8840', date: '2024-11-10', amount: 315000, status: 'Settled', method: 'NEFT Transfer', ref: 'CMS77810442' },
    { id: 'PAY-8702', date: '2024-10-31', amount: 250000, status: 'Settled', method: 'Direct Bank Transfer', ref: 'CMS77709212' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Supplier Earnings & Settlements</h2>
          <p className="text-sm text-gray-500">Track bulk sales revenue, average transaction volumes, and automated bank payouts</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => toast.success('Downloading Financial Statement PDF...')}
          className="btn-secondary flex items-center gap-2 self-start text-xs"
        >
          <Download className="w-3.5 h-3.5" /> Export Statements
        </motion.button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Current Month Revenue', val: '₹9,85,000', icon: DollarSign, color: 'text-forest-600' },
          { label: 'Cumulative Platform Sales', val: '₹48,20,000', icon: TrendingUp, color: 'text-gray-900' },
          { label: 'Average Bulk Order Value', val: '₹48,500', icon: ArrowUpRight, color: 'text-blue-600' },
          { label: 'Pending Settlement', val: '₹1,45,000', icon: CheckCircle2, color: 'text-amber-600' },
        ].map((item, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.07 }}
            whileHover={{ y: -3 }}
            className="card p-4"
          >
            <item.icon className={`w-5 h-5 ${item.color} mb-2`} />
            <div className={`text-xl font-extrabold ${item.color}`}>{item.val}</div>
            <div className="text-xs text-gray-500 mt-1">{item.label}</div>
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.15 }}
        className="card p-5"
      >
        <h3 className="font-bold text-gray-900 mb-4">Monthly Revenue Comparison (Last 6 Months)</h3>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={stats.revenueByMonth} barSize={32}>
            <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
            <Tooltip
              contentStyle={{ background: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid #d9e8dd', fontSize: '12px' }}
              formatter={v => [`₹${v.toLocaleString()}`, 'Monthly Sales']}
            />
            <Bar dataKey="revenue" radius={[10, 10, 4, 4]} animationDuration={1200} animationEasing="ease-out">
              {stats.revenueByMonth.map((_, idx) => (
                <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </motion.div>

      <div className="card p-5">
        <h3 className="font-bold text-gray-900 mb-4">Recent Bank Settlements</h3>
        <div className="space-y-3">
          {payouts.map((p, idx) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, x: -8 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.06 }}
              whileHover={{ x: 3 }}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-page border border-gray-100 rounded-xl"
            >
              <div>
                <div className="font-semibold text-sm text-gray-900">{p.id} · {p.method}</div>
                <div className="text-xs text-gray-500 mt-0.5">Reference: {p.ref} · Date: {p.date}</div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-base font-extrabold text-forest-700">₹{p.amount.toLocaleString()}</div>
                <span className="badge bg-green-100 text-green-700">{p.status}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
