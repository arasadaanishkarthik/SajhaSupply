<<<<<<< HEAD
import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Package, TrendingUp, ShoppingBag, AlertCircle, Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../hooks/useProducts';
import { apiRequest } from '../../lib/api';
=======
import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';
import { Package, TrendingUp, ShoppingBag, AlertCircle, Plus, Edit2, Trash2, Check, X } from 'lucide-react';
import { products } from '../../data/products';
import { groupOrders } from '../../data/groupOrders';
>>>>>>> origin/main
import { dashboardStats } from '../../data/aiInsights';
import { StatCard, Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';

<<<<<<< HEAD
const COLORS = ['#174C38', '#2F7655', '#F4B860', '#6B7280'];

export default function SupplierOverview() {
  const { currentUser } = useAuth();
  const { products: myProducts } = useProducts({ mine: true });
  const [orders, setOrders] = useState([]);
  const [bulkRequests, setBulkRequests] = useState([]);

  const loadSupplierData = async () => {
    const [ordRes, grpRes] = await Promise.all([
      apiRequest('/orders').catch(() => []),
      apiRequest('/group-orders?mine=true').catch(() => []),
    ]);
    setOrders(Array.isArray(ordRes) ? ordRes : []);
    setBulkRequests(Array.isArray(grpRes) ? grpRes : []);
  };

  useEffect(() => {
    loadSupplierData();
  }, []);

  const totalRevenue = orders
    .filter(o => !['rejected', 'cancelled'].includes(o.status))
    .reduce((sum, o) => sum + (o.subtotalAmount || 0), 0);

  const handleGroupAction = async (id, action) => {
    try {
      await apiRequest(`/group-orders/${id}/supplier-action`, { method: 'POST', body: { action } });
      toast.success(action === 'accept' ? 'Collective order confirmed!' : 'Collective order declined');
      loadSupplierData();
    } catch (err) {
      toast.error(err.message || 'Action failed');
    }
  };
=======
const stats = dashboardStats.supplier;
const COLORS = ['#174C38', '#3B82F6', '#F4B860', '#8B5CF6'];

export default function SupplierOverview() {
  const { currentUser } = useAuth();
  const myProducts = products.filter(p => p.supplierId === 's2');
  const bulkRequests = groupOrders.filter(go => go.supplierId === 's2' || go.status === 'active').slice(0, 4);
  const [localProds] = useState(myProducts);
  const [activeSlice, setActiveSlice] = useState(null);
>>>>>>> origin/main

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Supplier Dashboard</h2>
          <p className="text-gray-500 text-sm">{currentUser?.company || currentUser?.name}</p>
        </div>
<<<<<<< HEAD
        <Link to="/dashboard/supplier/inventory" className="btn-primary flex items-center gap-2 self-start text-xs">
          Manage Inventory
        </Link>
      </div>
=======
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          className="btn-primary flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" /> Add Product
        </motion.button>
      </motion.div>
>>>>>>> origin/main

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
<<<<<<< HEAD
        <StatCard title="Total Products" value={myProducts.length} icon={Package} color="forest" />
        <StatCard title="Orders Received" value={orders.length} icon={ShoppingBag} color="blue" />
        <StatCard title="Open Bulk Pools" value={bulkRequests.filter(g => ['active', 'target_achieved'].includes(g.status)).length} icon={AlertCircle} color="amber" />
        <StatCard title="Gross Order Value" value={`₹${totalRevenue.toLocaleString()}`} icon={TrendingUp} color="purple" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="font-bold text-gray-900 mb-4">Revenue Benchmark (₹)</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={dashboardStats.supplier.revenueByMonth}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={v => `${(v / 1000).toFixed(0)}K`} />
              <Tooltip formatter={v => [`₹${v.toLocaleString()}`, 'Revenue']} />
              <Bar dataKey="revenue" fill="#174C38" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card p-5">
          <h3 className="font-bold text-gray-900 mb-4">Orders by Category</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={dashboardStats.supplier.ordersByCategory} dataKey="orders" nameKey="category" cx="50%" cy="50%" outerRadius={70}>
                {dashboardStats.supplier.ordersByCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="font-bold text-gray-900 mb-4">Incoming Bulk Requests</h3>
        <div className="space-y-3">
          {bulkRequests.slice(0, 4).map(go => (
            <div key={go.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-page rounded-xl border border-gray-100">
=======
        <StatCard title="Total Products" value={stats.totalProducts} icon={Package} color="forest" variant="bloom" index={0} />
        <StatCard title="Active Orders" value={stats.activeOrders} icon={ShoppingBag} color="blue" variant="wave" index={1} />
        <StatCard title="Pending Requests" value={stats.pendingRequests} icon={AlertCircle} color="amber" variant="harvest" index={2} />
        <StatCard title="Monthly Revenue" value={`₹${(stats.monthlyRevenue / 1000).toFixed(0)}K`} icon={TrendingUp} color="purple" trend={8} variant="sprout" index={3} />
      </div>

      {/* Supplier Unique Charts: Curved Gradient Wave Area + Animated Donut Ring */}
      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
          whileHover={{ y: -2 }}
          className="card p-5"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-gray-900">Monthly Revenue Wave (₹)</h3>
              <p className="text-xs text-gray-500">Smooth bulk dispatch revenue trajectory</p>
            </div>
            <span className="badge bg-emerald-50 text-forest-700 border border-emerald-200">+18.4% Growth</span>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={stats.revenueByMonth}>
              <defs>
                <linearGradient id="supplierRevWave" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2F7655" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#9FCBA6" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}K`} />
              <Tooltip
                contentStyle={{ background: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid #d9e8dd', fontSize: '12px' }}
                formatter={v => [`₹${v.toLocaleString()}`, 'Revenue']}
              />
              <Area
                type="natural"
                dataKey="revenue"
                stroke="#174C38"
                strokeWidth={3}
                fill="url(#supplierRevWave)"
                dot={{ r: 4.5, fill: '#fff', stroke: '#174C38', strokeWidth: 2 }}
                activeDot={{ r: 7, fill: '#F4B860', stroke: '#174C38', strokeWidth: 2 }}
                animationDuration={1500}
                animationEasing="ease-in-out"
              />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          whileHover={{ y: -2 }}
          className="card p-5"
        >
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="font-bold text-gray-900">Orders by Category</h3>
              <p className="text-xs text-gray-500">Segmented wholesale category share</p>
            </div>
            <span className="badge bg-amber-50 text-amber-800 border border-amber-200">{stats.totalOrders} Orders</span>
          </div>
          <div className="flex items-center justify-center">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={stats.ordersByCategory}
                  dataKey="orders"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={4}
                  cornerRadius={6}
                  startAngle={90}
                  endAngle={-270}
                  animationDuration={1350}
                  onMouseEnter={(_, idx) => setActiveSlice(idx)}
                  onMouseLeave={() => setActiveSlice(null)}
                  label={({ percent }) => `${(percent * 100).toFixed(0)}%`}
                >
                  {stats.ordersByCategory.map((_, i) => (
                    <Cell
                      key={i}
                      fill={COLORS[i % COLORS.length]}
                      opacity={activeSlice === null || activeSlice === i ? 1 : 0.45}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ background: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid #d9e8dd', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 justify-center mt-1">
            {stats.ordersByCategory.map((c, i) => (
              <motion.span
                key={i}
                whileHover={{ scale: 1.06 }}
                onMouseEnter={() => setActiveSlice(i)}
                onMouseLeave={() => setActiveSlice(null)}
                className="flex items-center gap-1.5 text-xs text-gray-700 px-2.5 py-1 rounded-full bg-forest-50/50 border border-forest-100 cursor-default"
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i] }} /> {c.category}
              </motion.span>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Bulk Requests */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
        className="card p-5"
      >
        <h3 className="font-bold text-gray-900 mb-4">Incoming Bulk Requests</h3>
        <div className="space-y-3">
          {bulkRequests.map((go, i) => (
            <motion.div
              key={go.id}
              initial={{ opacity: 0, x: -10 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
              whileHover={{ x: 3 }}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-page rounded-xl border border-gray-100 transition-shadow hover:shadow-xs"
            >
>>>>>>> origin/main
              <div>
                <div className="font-semibold text-sm text-gray-900">{go.productName} · {go.productVariant}</div>
                <div className="text-xs text-gray-500 mt-0.5">{(go.villages || []).length} villages · {go.currentQty}/{go.targetQty} units</div>
              </div>
              <div className="flex items-center gap-2">
                <div className="text-right mr-2">
                  <div className="text-xs text-gray-500">Bulk Price</div>
                  <div className="font-bold text-forest-600">₹{go.effectiveBulkPrice ?? go.bulkPrice}</div>
                </div>
                {['active', 'target_achieved'].includes(go.status) ? (
                  <>
<<<<<<< HEAD
                    <button onClick={() => handleGroupAction(go.id, 'accept')} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1">
                      <Check className="w-3 h-3" /> Accept
                    </button>
                    <button onClick={() => handleGroupAction(go.id, 'reject')} className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1 text-red-600 border-red-200">
=======
                    <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => { toast.success(`Accepted: ${go.productName}`); }} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1">
                      <Check className="w-3 h-3" /> Accept
                    </motion.button>
                    <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => { toast.error(`Declined: ${go.productName}`); }} className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1 text-red-600 border-red-200">
>>>>>>> origin/main
                      <X className="w-3 h-3" /> Decline
                    </motion.button>
                  </>
                ) : (
                  <Badge status={go.status} />
                )}
              </div>
            </motion.div>
          ))}
        </div>
<<<<<<< HEAD
      </div>
=======
      </motion.div>

      {/* My Products */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
        className="card p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-900">My Products</h3>
          <button className="btn-primary flex items-center gap-1 text-xs py-2 px-3">
            <Plus className="w-3 h-3" /> Add
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                {['Product', 'Category', 'Unit Price', 'Bulk Price', 'Stock', 'Actions'].map(h => (
                  <th key={h} className="text-left pb-2 text-xs font-semibold text-gray-500 pr-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {localProds.map(p => (
                <tr key={p.id} className="hover:bg-forest-50/40 transition-colors">
                  <td className="py-2.5 font-medium text-gray-800 pr-4">{p.name} <span className="text-xs text-gray-400">{p.variant}</span></td>
                  <td className="py-2.5 text-gray-500 pr-4">{p.category}</td>
                  <td className="py-2.5 font-semibold pr-4">₹{p.unitPrice}</td>
                  <td className="py-2.5 text-forest-600 font-semibold pr-4">₹{p.bulkPrice}</td>
                  <td className="py-2.5 pr-4">
                    <span className={`font-medium ${p.stock < 500 ? 'text-orange-600' : 'text-gray-700'}`}>{p.stock}</span>
                  </td>
                  <td className="py-2.5">
                    <div className="flex gap-1">
                      <button onClick={() => toast.success('Edit mode (demo)')} className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => toast.error('Deleted (demo)')} className="p-1.5 text-red-400 hover:bg-red-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
>>>>>>> origin/main
    </div>
  );
}
