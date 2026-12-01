import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle,
  MapPin,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { dashboardStats } from '../../data/aiInsights';
import { orders as demoOrders } from '../../data/orders';
import { suppliers as demoSuppliers } from '../../data/suppliers';
import { villages as demoVillages } from '../../data/villages';
import { Badge, StatCard } from '../../components/common/UIComponents';

const formatRupees = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export default function AdminOverview() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    let active = true;

    if (isLocalDemoActive()) {
      setData(null);
      setApiError('');
      setLoading(false);
      return () => { active = false; };
    }

    apiRequest('/admin/overview')
      .then((result) => {
        if (active) setData(result);
      })
      .catch((error) => {
        if (active) {
          setData(null);
          setApiError(isApiUnavailable(error) ? '' : (error.message || 'Live admin metrics could not be loaded.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const stats = { ...dashboardStats.admin, ...data?.stats };
  const villages = Array.isArray(data?.villages) ? data.villages : demoVillages;
  const recentOrders = Array.isArray(data?.recentOrders) ? data.recentOrders : demoOrders;
  const hasSupplierList = Array.isArray(data?.suppliers);
  const suppliers = hasSupplierList ? data.suppliers : data ? [] : demoSuppliers;
  const activity = Array.isArray(stats.platformActivity)
    ? stats.platformActivity
    : dashboardStats.admin.platformActivity;

  const villageVolumes = useMemo(() => {
    const volumeByVillage = recentOrders.reduce((totals, order) => {
      const villageName = order.village || 'Unknown';
      totals[villageName] = (totals[villageName] || 0) + Number(order.totalAmount || 0);
      return totals;
    }, {});

    return villages.map((village) => ({
      ...village,
      totalValue: village.totalValue ?? volumeByVillage[village.name] ?? 0,
    }));
  }, [recentOrders, villages]);

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{t('admin.adminOverview')}</h2>
          <p className="text-gray-500 text-sm">
            {data?.isDemoScope ? t('admin.demoScopeSub', 'Isolated Demo Platform Metrics') : t('admin.overviewSub', 'Platform health and performance at a glance')}
          </p>
        </div>
        <span className={`badge border ${data ? 'bg-emerald-50 text-forest-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
          {loading ? t('admin.loadingMetrics', 'Loading metrics') : data ? t('admin.liveApi', 'Live API') : t('admin.demoData', 'Demo data')}
        </span>
      </motion.div>

      {!loading && !data && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {t('admin.localFixturesNotice', 'Showing local dashboard fixtures because live admin metrics are unavailable.')}
          {apiError && <span className="block mt-1 text-amber-800">{apiError}</span>}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('admin.totalUsers', 'Total Users')} value={stats.totalUsers} icon={Users} color="forest" trend={!data ? 5 : undefined} variant="sprout" index={0} />
        <StatCard title={t('admin.shopkeepersCount', 'Shopkeepers')} value={stats.totalShopkeepers} icon={ShoppingBag} color="blue" variant="ripple" index={1} />
        <StatCard title={t('admin.activeVillages', 'Active Villages')} value={stats.totalVillages} icon={MapPin} color="amber" variant="harvest" index={2} />
        <StatCard title={t('admin.procurementValue', 'Procurement Value')} value={formatRupees(stats.totalProcurementValue)} icon={TrendingUp} color="purple" trend={!data ? 12 : undefined} variant="bloom" index={3} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title={t('admin.collectivePools', 'Collective Pools')} value={stats.totalCollectiveOrders} icon={Package} color="forest" variant="wave" index={4} />
        <StatCard title={t('admin.suppliersCount', 'Suppliers')} value={stats.totalSuppliers} icon={CheckCircle} color="blue" variant="glide" index={5} />
        <StatCard title={t('admin.completedOrders', 'Completed Orders')} value={stats.completedOrders} icon={CheckCircle} color="amber" variant="sprout" index={6} />
        <StatCard title={t('admin.savingsGenerated', 'Savings Generated')} value={formatRupees(stats.totalSavingsGenerated)} icon={TrendingUp} color="purple" variant="harvest" index={7} />
        <StatCard title="Open Disputes" value={stats.openDisputes ?? 0} icon={AlertCircle} color="red" variant="bloom" index={8} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.14 }}
          className="card p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-bold text-gray-900">Platform Growth Stream</h3>
              <p className="text-xs text-gray-500">Sample monthly user and order activity</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="text-amber-700">Users</span>
              <span className="text-forest-700">Orders</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={activity}>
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
              <Tooltip contentStyle={{ background: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid #d9e8dd', fontSize: '12px' }} />
              <Area type="monotone" dataKey="users" stroke="#D99429" strokeWidth={2.5} fill="url(#adminUsersArea)" name="Users" animationDuration={1200} />
              <Area type="monotone" dataKey="orders" stroke="#174C38" strokeWidth={2.5} fill="url(#adminOrdersArea)" name="Orders" animationDuration={1200} />
            </AreaChart>
          </ResponsiveContainer>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="card p-5"
        >
          <h3 className="font-bold text-gray-900 mb-1">Village Procurement Volume</h3>
          <p className="text-xs text-gray-500 mb-3">Order value by village (₹)</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={villageVolumes}>
              <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64746B' }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value / 1000)}K`} />
              <Tooltip formatter={(value) => [formatRupees(value), 'Order value']} />
              <Bar dataKey="totalValue" fill="#174C38" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </motion.section>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card p-5">
          <h3 className="font-bold text-gray-900 mb-4">Village Hub Savings</h3>
          <div className="space-y-3">
            {villages.map((village) => (
              <div key={village.id || village.name} className="flex items-center justify-between gap-3 p-3 bg-page rounded-xl">
                <div>
                  <div className="font-semibold text-sm text-gray-900">{village.name}</div>
                  <div className="text-xs text-gray-500">{village.totalOrders || 0} orders</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-forest-600 text-sm">{formatRupees(village.totalSavings)} saved</div>
                  <div className="text-xs text-gray-400">{formatRupees(village.totalValue)} volume</div>
                </div>
              </div>
            ))}
            {villages.length === 0 && <p className="text-xs text-gray-400">No village metrics available.</p>}
          </div>
        </section>

        <section className="card p-5">
          <h3 className="font-bold text-gray-900 mb-4">Registered Suppliers</h3>
          {!hasSupplierList && data && (
            <p className="text-xs text-gray-500 mb-3">The live admin overview API does not include supplier directory records.</p>
          )}
          {!data && <p className="text-xs text-gray-500 mb-3">Local supplier previews; not live directory records.</p>}
          <div className="grid sm:grid-cols-2 gap-3">
            {suppliers.map((supplier) => (
              <motion.div
                key={supplier.id || supplier.name}
                whileHover={{ y: -2 }}
                className="p-4 bg-page rounded-xl border border-gray-100"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-sm" style={{ backgroundColor: supplier.color || '#174C38' }}>
                    {supplier.avatar || supplier.name?.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-gray-900 truncate">{supplier.name}</div>
                    <div className="text-xs text-gray-500 truncate">{supplier.location || supplier.city}</div>
                  </div>
                </div>
                <div className="flex justify-between gap-2 text-xs text-gray-500">
                  <span>{supplier.totalOrders || 0} orders</span>
                  <span>★ {supplier.rating || '—'}</span>
                  <Badge status={supplier.verified ? 'verified' : 'pending'} label={supplier.verified ? 'Verified' : 'Pending'} />
                </div>
              </motion.div>
            ))}
            {suppliers.length === 0 && <p className="text-xs text-gray-400">No supplier directory records are available.</p>}
          </div>
        </section>
      </div>

      <section className="card p-5">
        <h3 className="font-bold text-gray-900 mb-4">Recent Platform Orders</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="border-b border-gray-100">
                {['Order', 'Product', 'Village', 'Amount', 'Type', 'Status'].map((heading) => (
                  <th key={heading} className="text-left pb-2 text-xs font-semibold text-gray-500 pr-4">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {recentOrders.slice(0, 8).map((order) => {
                const id = order.id || order._id || order.orderNumber;
                const productName = order.items?.[0]?.productName || order.items?.[0]?.name || order.productName || 'Order';
                return (
                  <tr key={id} className="hover:bg-forest-50/40">
                    <td className="py-2.5 text-xs font-mono text-gray-500 pr-4">{order.orderNumber || id}</td>
                    <td className="py-2.5 font-medium text-gray-800 pr-4">{productName}</td>
                    <td className="py-2.5 text-gray-600 pr-4">{order.village || '—'}</td>
                    <td className="py-2.5 font-semibold pr-4">{formatRupees(order.totalAmount ?? order.subtotalAmount)}</td>
                    <td className="py-2.5 pr-4"><Badge status={order.orderType || 'individual'} /></td>
                    <td className="py-2.5"><Badge status={order.status || 'pending'} /></td>
                  </tr>
                );
              })}
              {recentOrders.length === 0 && (
                <tr><td colSpan="6" className="py-6 text-center text-xs text-gray-400">No platform orders yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
