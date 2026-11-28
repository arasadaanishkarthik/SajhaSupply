<<<<<<< HEAD
import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Users, Package, ShoppingBag, TrendingUp, MapPin, CheckCircle, AlertCircle } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { StatCard, Badge } from '../../components/common/UIComponents';
=======
import { motion } from 'framer-motion';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Users, Package, ShoppingBag, TrendingUp, MapPin, CheckCircle } from 'lucide-react';
import { dashboardStats } from '../../data/aiInsights';
import { orders } from '../../data/orders';
import { villages } from '../../data/villages';
import { suppliers } from '../../data/suppliers';
import { StatCard, Badge } from '../../components/common/UIComponents';

const stats = dashboardStats.admin;
>>>>>>> origin/main

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/overview')
      .then(res => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  const stats = data?.stats || {};
  const villages = data?.villages || [];
  const recentOrders = data?.recentOrders || [];

  return (
    <div className="space-y-6">
<<<<<<< HEAD
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Admin Overview</h2>
          <p className="text-gray-500 text-sm">
            {data?.isDemoScope ? 'Isolated Demo Platform Metrics' : 'Production Platform Health & Performance'}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="card p-6 text-sm text-gray-500">Loading platform overview...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Total Users" value={stats.totalUsers || 0} icon={Users} color="forest" />
            <StatCard title="Shopkeepers" value={stats.totalShopkeepers || 0} icon={ShoppingBag} color="blue" />
            <StatCard title="Active Villages" value={stats.totalVillages || 0} icon={MapPin} color="amber" />
            <StatCard title="Procurement Value" value={`₹${(stats.totalProcurementValue || 0).toLocaleString()}`} icon={TrendingUp} color="purple" />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Collective Pools" value={stats.totalCollectiveOrders || 0} icon={Package} color="forest" />
            <StatCard title="Suppliers" value={stats.totalSuppliers || 0} icon={CheckCircle} color="blue" />
            <StatCard title="Completed Orders" value={stats.completedOrders || 0} icon={CheckCircle} color="amber" />
            <StatCard title="Open Disputes" value={stats.openDisputes || 0} icon={AlertCircle} color="purple" />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h3 className="font-bold text-gray-900 mb-4">Village Procurement Volume</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={villages}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="totalValue" fill="#174C38" radius={[4, 4, 0, 0]} name="Order Value (₹)" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card p-5">
              <h3 className="font-bold text-gray-900 mb-4">Village Hub Savings</h3>
              <div className="space-y-3">
                {villages.map((v, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-page rounded-xl">
                    <div>
                      <div className="font-semibold text-sm text-gray-900">{v.name}</div>
                      <div className="text-xs text-gray-500">{v.totalOrders} orders</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-forest-600 text-sm">₹{(v.totalSavings || 0).toLocaleString()} saved</div>
                      <div className="text-xs text-gray-400">₹{(v.totalValue || 0).toLocaleString()} volume</div>
                    </div>
                  </div>
                ))}
                {villages.length === 0 && <p className="text-xs text-gray-400">No village order metrics yet.</p>}
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-bold text-gray-900 mb-4">Recent Platform Orders</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    {['Order', 'Product', 'Village', 'Amount', 'Type', 'Status'].map(h => (
                      <th key={h} className="text-left pb-2 text-xs font-semibold text-gray-500 pr-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {recentOrders.map(o => (
                    <tr key={o.id} className="hover:bg-gray-50">
                      <td className="py-2.5 text-xs font-mono text-gray-500 pr-4">{o.orderNumber}</td>
                      <td className="py-2.5 font-medium text-gray-800 pr-4">{o.items?.[0]?.productName || 'Order'}</td>
                      <td className="py-2.5 text-gray-600 pr-4">{o.village}</td>
                      <td className="py-2.5 font-semibold pr-4">₹{o.totalAmount?.toLocaleString()}</td>
                      <td className="py-2.5 pr-4"><Badge status={o.orderType} /></td>
                      <td className="py-2.5"><Badge status={o.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
=======
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h2 className="text-2xl font-bold text-gray-900">Admin Overview</h2>
        <p className="text-gray-500 text-sm">Platform health and performance at a glance</p>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Users" value={stats.totalUsers} icon={Users} color="forest" trend={5} variant="sprout" index={0} />
        <StatCard title="Shopkeepers" value={stats.totalShopkeepers} icon={ShoppingBag} color="blue" variant="ripple" index={1} />
        <StatCard title="Total Villages" value={stats.totalVillages} icon={MapPin} color="amber" variant="harvest" index={2} />
        <StatCard title="Procurement Value" value={`₹${(stats.totalProcurementValue / 100000).toFixed(1)}L`} icon={TrendingUp} color="purple" trend={12} variant="bloom" index={3} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Collective Orders" value={stats.totalCollectiveOrders} icon={Package} color="forest" variant="wave" index={4} />
        <StatCard title="Total Suppliers" value={stats.totalSuppliers} icon={CheckCircle} color="blue" variant="glide" index={5} />
        <StatCard title="Completed Orders" value={stats.completedOrders} icon={CheckCircle} color="amber" variant="sprout" index={6} />
        <StatCard title="Savings Generated" value={`₹${(stats.totalSavingsGenerated / 1000).toFixed(0)}K`} icon={TrendingUp} color="purple" variant="harvest" index={7} />
      </div>

      {/* Admin Unique Chart: Dual Layered Smooth Area Flow + Animated Village Overview */}
      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.14 }}
          whileHover={{ y: -2 }}
          className="card p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-bold text-gray-900">Platform Growth Stream</h3>
              <p className="text-xs text-gray-500">Registered users vs collective order volume</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-amber-700">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Users
              </span>
              <span className="inline-flex items-center gap-1.5 text-forest-700">
                <span className="w-2.5 h-2.5 rounded-full bg-forest-600" /> Orders
              </span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={stats.platformActivity}>
              <defs>
                <linearGradient id="adminUsersArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F4B860" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#F4B860" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="adminOrdersArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#174C38" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#174C38" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid #d9e8dd', fontSize: '12px' }}
              />
              <Area
                type="monotone"
                dataKey="users"
                stroke="#D99429"
                strokeWidth={2.5}
                fill="url(#adminUsersArea)"
                dot={{ r: 3.5, fill: '#F4B860' }}
                name="Users"
                animationDuration={1500}
                animationEasing="ease-out"
              />
              <Area
                type="monotone"
                dataKey="orders"
                stroke="#174C38"
                strokeWidth={2.5}
                fill="url(#adminOrdersArea)"
                dot={{ r: 3.5, fill: '#174C38' }}
                name="Orders"
                animationDuration={1500}
                animationBegin={250}
                animationEasing="ease-out"
              />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Villages */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.22 }}
          className="card p-5"
        >
          <h3 className="font-bold text-gray-900 mb-4">Village Overview</h3>
          <div className="space-y-3">
            {villages.map((v, i) => (
              <motion.div
                key={v.id}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.18 + i * 0.06 }}
                whileHover={{ x: 4 }}
                className="flex items-center justify-between p-3 bg-page rounded-xl border border-transparent hover:border-forest-100 transition-colors"
              >
                <div>
                  <div className="font-semibold text-sm text-gray-900">{v.name}</div>
                  <div className="text-xs text-gray-500">{v.district} · {v.activeShopkeepers} active shops</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-forest-600 text-sm">₹{(v.totalSavings / 1000).toFixed(1)}K saved</div>
                  <div className="text-xs text-gray-400">{v.totalOrders} orders</div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Recent Orders */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
        className="card p-5"
      >
        <h3 className="font-bold text-gray-900 mb-4">Recent Platform Activity</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                {['Order ID', 'Product', 'Village', 'Amount', 'Type', 'Status'].map(h => (
                  <th key={h} className="text-left pb-2 text-xs font-semibold text-gray-500 pr-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {recentActivity.map((o, i) => (
                <motion.tr
                  key={o.id}
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                  className="hover:bg-forest-50/40 transition-colors"
                >
                  <td className="py-2.5 text-xs text-gray-500 pr-4">{o.id}</td>
                  <td className="py-2.5 font-medium text-gray-800 pr-4">{o.productName}</td>
                  <td className="py-2.5 text-gray-600 pr-4">{o.village}</td>
                  <td className="py-2.5 font-semibold pr-4">₹{o.totalAmount.toLocaleString()}</td>
                  <td className="py-2.5 pr-4"><Badge status={o.orderType} label={o.orderType === 'collective' ? '🤝 Collective' : '👤 Individual'} /></td>
                  <td className="py-2.5"><Badge status={o.status} /></td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Suppliers */}
      <div className="card p-5">
        <h3 className="font-bold text-gray-900 mb-4">Registered Suppliers</h3>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map((s, i) => (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, scale: 0.96 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
              whileHover={{ y: -3 }}
              className="p-4 bg-page rounded-xl border border-gray-100 hover:border-forest-200 transition-colors"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-sm" style={{ backgroundColor: s.color }}>
                  {s.avatar}
                </div>
                <div>
                  <div className="font-semibold text-sm text-gray-900">{s.name}</div>
                  <div className="text-xs text-gray-500">{s.location}</div>
                </div>
              </div>
              <div className="flex justify-between text-xs text-gray-500">
                <span>{s.totalOrders} orders</span>
                <span>★ {s.rating}</span>
                <Badge status={s.verified ? 'verified' : 'pending'} label={s.verified ? '✓ Verified' : 'Pending'} />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
>>>>>>> origin/main
    </div>
  );
}
