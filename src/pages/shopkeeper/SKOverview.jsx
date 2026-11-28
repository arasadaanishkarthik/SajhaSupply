import { motion } from 'framer-motion';
import { ComposedChart, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingDown, Truck, ShoppingBag, Users, ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { StatCard, Badge, ProgressBar } from '../../components/common/UIComponents';
import { dashboardStats, aiInsights } from '../../data/aiInsights';
import { orders } from '../../data/orders';
import { groupOrders } from '../../data/groupOrders';

const stats = dashboardStats.shopkeeper;

export default function SKOverview() {
  const { currentUser } = useAuth();
  const myOrders = orders.filter(o => o.shopkeeperId === 'u1').slice(0, 5);
  const activeGOs = groupOrders.filter(go => go.status === 'active').slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Welcome Bar in Frosted Glass */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/80"
      >
        <div>
          <div className="text-xs font-bold text-forest-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-forest-600 animate-pulse" /> Shopkeeper Portal
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#17251F] tracking-tight flex items-center gap-2">
            <span>Namaste, {currentUser?.name?.split(' ')[0]}</span>
            <motion.span
              animate={{ rotate: [0, 16, -8, 14, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 4, ease: 'easeInOut' }}
              className="inline-block origin-bottom-right"
            >
              👋
            </motion.span>
          </h2>
          <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
            {currentUser?.shopName || 'Yadav General Store'} · {currentUser?.village} Village Hub ({currentUser?.district}, UP)
          </p>
        </div>
        <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
          <Link to="/dashboard/shopkeeper/group-orders" className="btn-primary flex items-center gap-2 self-start sm:self-auto text-xs py-2.5 px-4 shadow-md">
            <Users className="w-4 h-4" /> Browse Group Orders
          </Link>
        </motion.div>
      </motion.div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Orders" value={stats.totalOrders} icon={ShoppingBag} color="forest" trend={8} variant="sprout" index={0} />
        <StatCard title="Active Group Orders" value={stats.activeGroupOrders} icon={Users} color="blue" variant="ripple" index={1} />
        <StatCard title="Total Savings" value={`₹${stats.totalSavings.toLocaleString()}`} icon={TrendingDown} color="amber" trend={12} variant="harvest" index={2} />
        <StatCard title="Pending Deliveries" value={stats.pendingDeliveries} icon={Truck} color="purple" variant="glide" index={3} />
      </div>

      {/* Chart + AI Recommendations */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Shopkeeper Unique Chart: Composed Area (Savings) + Gradient Bars (Orders) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          whileHover={{ y: -2 }}
          className="glass-card p-5 lg:col-span-2 border border-white/80 transition-shadow duration-300 hover:shadow-card-hover"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-bold text-sm text-[#17251F]">Procurement & Savings Activity</h3>
              <p className="text-xs text-[#64746B]">Monthly order count (bars) vs rupee savings unlocked (area wave)</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-forest-700">
                <span className="w-2.5 h-2.5 rounded-sm bg-forest-600" /> Orders
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-700">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Savings
              </span>
              <span className="badge bg-forest-50/80 text-forest-700 border border-forest-100">6 Months</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={aiInsights.monthlyActivity}>
              <defs>
                <linearGradient id="skSavingsArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F4B860" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#F4B860" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="skOrdersBar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#174C38" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#53A263" stopOpacity={0.85} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e9efeb" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#9A6712' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${v}`} />
              <Tooltip
                contentStyle={{ background: 'rgba(255,255,255,0.94)', backdropFilter: 'blur(10px)', borderRadius: '14px', border: '1px solid #d9e8dd', fontSize: '12px', boxShadow: '0 8px 24px rgba(23,76,56,0.1)' }}
                formatter={(v, n) => [n === 'savings' ? `₹${v.toLocaleString()}` : `${v} orders`, n === 'savings' ? 'Savings Unlocked' : 'Orders Placed']}
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="savings"
                stroke="#D99429"
                strokeWidth={2.5}
                fill="url(#skSavingsArea)"
                dot={{ r: 4, fill: '#F4B860', stroke: '#fff', strokeWidth: 1.5 }}
                activeDot={{ r: 6 }}
                animationDuration={1500}
                animationEasing="ease-out"
              />
              <Bar
                yAxisId="left"
                dataKey="orders"
                barSize={24}
                fill="url(#skOrdersBar)"
                radius={[8, 8, 2, 2]}
                animationDuration={1100}
                animationBegin={200}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </motion.div>

        {/* AI Recommendations */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.22 }}
          className="glass-card p-5 border border-white/80 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-2 mb-3">
              <motion.div
                animate={{ rotate: [0, 12, -8, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                className="w-7 h-7 bg-purple-100/80 rounded-lg flex items-center justify-center text-purple-700"
              >
                <Sparkles className="w-4 h-4" />
              </motion.div>
              <h3 className="font-bold text-sm text-[#17251F]">Smart AI Advice</h3>
            </div>
            <div className="space-y-2.5">
              {aiInsights.recommendations.slice(0, 3).map((rec, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.25 + i * 0.08 }}
                  whileHover={{ x: 3 }}
                  className={`p-3 rounded-xl border text-xs transition-shadow hover:shadow-xs ${
                    rec.priority === 'high' ? 'bg-red-50/60 border-red-100' : 'bg-forest-50/60 border-forest-100'
                  }`}
                >
                  <div className="font-bold text-[#17251F] mb-0.5">{rec.title}</div>
                  <div className="text-[#64746B] leading-relaxed line-clamp-2">{rec.description}</div>
                  {rec.saving > 0 && (
                    <div className="text-forest-700 font-bold mt-1">Unlock ₹{rec.saving.toLocaleString()} savings</div>
                  )}
                </motion.div>
              ))}
            </div>
          </div>
          <Link to="/dashboard/shopkeeper/ai-insights" className="flex items-center gap-1 text-xs text-forest-700 font-bold mt-3 hover:gap-2 transition-all">
            Open AI Assistant <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </motion.div>
      </div>

      {/* Active Group Orders */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
        className="glass-card p-5 border border-white/80"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-sm text-[#17251F]">Active Village Group Orders</h3>
            <p className="text-xs text-[#64746B]">Orders currently pooling demand across neighbouring villages</p>
          </div>
          <Link to="/dashboard/shopkeeper/group-orders" className="text-xs text-forest-700 font-bold hover:underline">
            View All (8)
          </Link>
        </div>
        <div className="space-y-3.5">
          {activeGOs.map((go, i) => {
            const pct = Math.round((go.currentQty / go.targetQty) * 100);
            return (
              <motion.div
                key={go.id}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.07 }}
                whileHover={{ y: -2, boxShadow: '0 8px 24px rgba(23, 76, 56, 0.08)' }}
                className="p-4 bg-white/75 rounded-xl border border-forest-100/80 transition-colors hover:border-forest-200"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-2.5">
                  <div>
                    <div className="font-bold text-sm text-[#17251F]">{go.productName} ({go.productVariant})</div>
                    <div className="text-xs text-[#64746B] mt-0.5">
                      {go.villages.length} collaborating villages · Supplier: {go.supplierName}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#64746B]">Wholesale Discount</div>
                    <div className="font-extrabold text-forest-700 text-sm">Save ₹{go.savingsPerUnit}/unit</div>
                  </div>
                </div>
                <ProgressBar value={go.currentQty} max={go.targetQty} />
                <div className="flex justify-between text-[11px] text-[#64746B] mt-1.5">
                  <span className="font-medium text-[#17251F]">{go.currentQty} of {go.targetQty} units collected ({pct}%)</span>
                  <span>Closes: {go.deadline}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      {/* Recent Orders Table */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
        className="glass-card p-5 border border-white/80 overflow-hidden"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-sm text-[#17251F]">Recent Purchases</h3>
            <p className="text-xs text-[#64746B]">Your shop's latest fulfillment transactions</p>
          </div>
          <Link to="/dashboard/shopkeeper/tracking" className="text-xs text-forest-700 font-bold hover:underline">
            Track Deliveries
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[#64746B]">
                <th className="pb-2.5 font-bold uppercase tracking-wider">Order ID</th>
                <th className="pb-2.5 font-bold uppercase tracking-wider">Product</th>
                <th className="pb-2.5 font-bold uppercase tracking-wider">Qty</th>
                <th className="pb-2.5 font-bold uppercase tracking-wider">Amount</th>
                <th className="pb-2.5 font-bold uppercase tracking-wider">Type</th>
                <th className="pb-2.5 font-bold uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100/60">
              {myOrders.map((o, i) => (
                <motion.tr
                  key={o.id}
                  initial={{ opacity: 0, x: -8 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                  className="hover:bg-forest-50/45 transition-colors"
                >
                  <td className="py-2.5 font-mono text-[#64746B]">{o.id}</td>
                  <td className="py-2.5 font-bold text-[#17251F]">{o.productName}</td>
                  <td className="py-2.5 text-[#17251F]">{o.qty} units</td>
                  <td className="py-2.5 font-extrabold text-[#17251F]">₹{o.totalAmount.toLocaleString()}</td>
                  <td className="py-2.5">
                    <Badge status={o.orderType} label={o.orderType === 'collective' ? '🤝 Collective' : '👤 Individual'} />
                  </td>
                  <td className="py-2.5"><Badge status={o.status} /></td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
