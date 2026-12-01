import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ComposedChart, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingDown, Truck, ShoppingBag, Users, ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { StatCard, Badge, ProgressBar } from '../../components/common/UIComponents';
import { aiInsights } from '../../data/aiInsights';
import { groupOrders as demoGroupOrders } from '../../data/groupOrders';
import { orders as demoOrders } from '../../data/orders';

const formatRupees = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export default function SKOverview() {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const [orders, setOrders] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [orderSource, setOrderSource] = useState('api');
  const [groupSource, setGroupSource] = useState('api');
  const [apiError, setApiError] = useState('');

  const loadShopkeeperData = useCallback(async () => {
    if (currentUser?.isLocalDemo) {
      setOrders(demoOrders.filter((order) => order.shopkeeperId === currentUser.id));
      let sourceGroups = demoGroupOrders;
      try {
        const stored = JSON.parse(localStorage.getItem('sajha_demo_group_orders_v1') || 'null');
        if (Array.isArray(stored) && stored.length > 0) sourceGroups = stored;
      } catch {
        // fallback to seed
      }
      setGroups(sourceGroups.filter((group) => group.villages?.some((village) => village.villageName === currentUser.village)));
      setOrderSource('demo');
      setGroupSource('demo');
      setApiError('');
      setLoading(false);
      return;
    }

    const [orderResult, groupResult] = await Promise.allSettled([
      apiRequest('/orders'),
      apiRequest('/group-orders'),
    ]);

    const errors = [];
    if (orderResult.status === 'fulfilled' && Array.isArray(orderResult.value)) {
      setOrders(orderResult.value);
      setOrderSource('api');
    } else {
      const error = orderResult.status === 'rejected' ? orderResult.reason : null;
      errors.push(error?.message || 'Orders could not be loaded.');
      setOrderSource('sample');
      setOrders(demoOrders.slice(0, 5));
    }

    if (groupResult.status === 'fulfilled' && Array.isArray(groupResult.value)) {
      setGroups(groupResult.value);
      setGroupSource('api');
    } else {
      const error = groupResult.status === 'rejected' ? groupResult.reason : null;
      errors.push(error?.message || 'Collective orders could not be loaded.');
      setGroupSource('sample');
      setGroups(demoGroupOrders.filter((g) => g.status === 'active').slice(0, 3));
    }

    setApiError(errors.join(' '));
    setLoading(false);
  }, [currentUser]);

  useEffect(() => {
    loadShopkeeperData();
  }, [loadShopkeeperData]);

  const totalSavings = useMemo(
    () => orders.reduce((sum, order) => sum + Number(order.totalSavings ?? order.savings ?? 0), 0),
    [orders],
  );
  const pendingDeliveries = orders.filter((order) => !['delivered', 'rejected', 'cancelled'].includes(order.status)).length;
  const activeGroups = groups.filter((group) => ['active', 'target_achieved'].includes(group.status)).slice(0, 3);

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/80"
      >
        <div>
          <div className="text-xs font-bold text-forest-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-forest-600 animate-pulse" /> {t('shopkeeper.portalTitle', 'Shopkeeper Portal')}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#17251F] tracking-tight flex items-center gap-2">
            <span>{t('common.namaste', 'Namaste')}, {currentUser?.name?.split(' ')[0]}</span>
            <motion.span
              animate={{ rotate: [0, 16, -8, 14, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 4, ease: 'easeInOut' }}
              className="inline-block origin-bottom-right"
            >
              👋
            </motion.span>
          </h2>
          <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
            {currentUser?.shopName || t('shopkeeper.defaultShopName', 'Kirana Store')} · {currentUser?.village || t('shopkeeper.defaultVillage', 'Village Hub')}
          </p>
        </div>
        <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
          <Link to="/dashboard/shopkeeper/group-orders" className="btn-primary flex items-center gap-2 self-start sm:self-auto text-xs py-2.5 px-4 shadow-md">
            <Users className="w-4 h-4" /> {t('shopkeeper.browseGroupOrders', 'Browse Group Orders')}
          </Link>
        </motion.div>
      </motion.div>

      <div className="flex flex-wrap gap-2 text-[11px]">
        <span className="badge border border-gray-200 bg-white text-gray-600">{t('shopkeeper.ordersSource', 'Orders')}: {orderSource === 'api' ? 'API' : orderSource === 'demo' ? t('common.demoPreview', 'Demo preview') : t('common.unavailable', 'Unavailable')}</span>
        <span className="badge border border-gray-200 bg-white text-gray-600">{t('shopkeeper.groupOrdersSource', 'Group orders')}: {groupSource === 'api' ? 'API' : groupSource === 'demo' ? t('common.demoPreview', 'Demo preview') : t('common.unavailable', 'Unavailable')}</span>
      </div>
      {apiError && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {apiError}
          <span className="block mt-1">{t('shopkeeper.previewDisclaimer', 'Any local preview records are labeled above and are not live transactions.')}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('shopkeeper.totalOrders', 'Total Orders')} value={orders.length} icon={ShoppingBag} color="forest" variant="sprout" index={0} />
        <StatCard title={t('shopkeeper.activeGroupOrders', 'Active Group Orders')} value={groups.filter((group) => ['active', 'target_achieved'].includes(group.status)).length} icon={Users} color="blue" variant="ripple" index={1} />
        <StatCard title={t('shopkeeper.totalSavings', 'Total Savings')} value={formatRupees(totalSavings)} icon={TrendingDown} color="amber" variant="harvest" index={2} />
        <StatCard title={t('shopkeeper.pendingDeliveries', 'Pending Deliveries')} value={pendingDeliveries} icon={Truck} color="purple" variant="glide" index={3} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          whileHover={{ y: -2 }}
          className="glass-card p-5 lg:col-span-2 border border-white/80 transition-shadow duration-300 hover:shadow-card-hover"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-bold text-sm text-[#17251F]">{t('shopkeeper.chartTitle', 'Procurement & Savings Activity')}</h3>
              <p className="text-xs text-[#64746B]">{t('shopkeeper.chartSubtitle', 'Sample monthly order count and savings visualization')}</p>
            </div>
            <span className="badge bg-amber-50 text-amber-800 border border-amber-200">{t('shopkeeper.sampleTrend', 'Sample trend')}</span>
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
              <YAxis yAxisId="orders" tick={{ fontSize: 11, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="savings" orientation="right" tick={{ fontSize: 11, fill: '#9A6712' }} axisLine={false} tickLine={false} tickFormatter={(value) => `₹${value}`} />
              <Tooltip
                contentStyle={{ background: 'rgba(255,255,255,0.94)', borderRadius: '14px', border: '1px solid #d9e8dd', fontSize: '12px' }}
                formatter={(value, name) => [name === 'savings' ? formatRupees(value) : `${value} orders`, name === 'savings' ? 'Sample savings' : 'Sample orders']}
              />
              <Area yAxisId="savings" type="monotone" dataKey="savings" stroke="#D99429" strokeWidth={2.5} fill="url(#skSavingsArea)" animationDuration={1200} />
              <Bar yAxisId="orders" dataKey="orders" barSize={24} fill="url(#skOrdersBar)" radius={[8, 8, 2, 2]} animationDuration={1000} />
            </ComposedChart>
          </ResponsiveContainer>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.22 }}
          className="glass-card p-5 border border-white/80 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-7 h-7 bg-purple-100/80 rounded-lg flex items-center justify-center text-purple-700"><Sparkles className="w-4 h-4" /></span>
              <h3 className="font-bold text-sm text-[#17251F]">Smart Procurement Tips</h3>
            </div>
            <p className="text-[11px] text-gray-500 mb-3">Recommendations use project sample data, not your live order history.</p>
            <div className="space-y-2.5">
              {aiInsights.recommendations.slice(0, 3).map((recommendation) => (
                <div
                  key={recommendation.title}
                  className={`p-3 rounded-xl border text-xs ${recommendation.priority === 'high' ? 'bg-red-50/60 border-red-100' : 'bg-forest-50/60 border-forest-100'}`}
                >
                  <div className="font-bold text-[#17251F] mb-0.5">{recommendation.title}</div>
                  <div className="text-[#64746B] leading-relaxed line-clamp-2">{recommendation.description}</div>
                  {recommendation.saving > 0 && <div className="text-forest-700 font-bold mt-1">Sample savings: {formatRupees(recommendation.saving)}</div>}
                </div>
              ))}
            </div>
          </div>
          <Link to="/dashboard/shopkeeper/ai-insights" className="flex items-center gap-1 text-xs text-forest-700 font-bold mt-3 hover:gap-2 transition-all">
            Open AI Assistant <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </motion.section>
      </div>

      <motion.section
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
        className="glass-card p-5 border border-white/80"
      >
        <div className="flex items-center justify-between mb-4 gap-3">
          <div>
            <h3 className="font-bold text-sm text-[#17251F]">Active Village Group Orders</h3>
            <p className="text-xs text-[#64746B]">Orders currently pooling demand across neighbouring villages</p>
          </div>
          <Link to="/dashboard/shopkeeper/group-orders" className="text-xs text-forest-700 font-bold hover:underline">
            View All ({groups.length})
          </Link>
        </div>
        <div className="space-y-3.5">
          {activeGroups.map((group, index) => {
            const target = Number(group.targetQty || 0);
            const current = Number(group.currentQty || 0);
            const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
            return (
              <motion.div
                key={group.id || group._id}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.07 }}
                whileHover={{ y: -2 }}
                className="p-4 bg-white/75 rounded-xl border border-forest-100/80"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-2.5">
                  <div>
                    <div className="font-bold text-sm text-[#17251F]">{group.productName || group.title} {group.productVariant ? `(${group.productVariant})` : ''}</div>
                    <div className="text-xs text-[#64746B] mt-0.5">
                      {(group.villages || []).length} collaborating villages · Supplier: {group.supplierName || '—'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#64746B]">Wholesale Discount</div>
                    <div className="font-extrabold text-forest-700 text-sm">{group.savingsPerUnit ? `Save ${formatRupees(group.savingsPerUnit)}/${group.unit || 'unit'}` : 'Collective price'}</div>
                  </div>
                </div>
                <ProgressBar value={current} max={target || 1} />
                <div className="flex justify-between text-[11px] text-[#64746B] mt-1.5">
                  <span className="font-medium text-[#17251F]">{current} of {target || '—'} units collected ({percent}%)</span>
                  <span>{group.deadline ? `Closes: ${new Date(group.deadline).toLocaleDateString()}` : ''}</span>
                </div>
              </motion.div>
            );
          })}
          {!loading && activeGroups.length === 0 && <p className="text-xs text-[#64746B]">No active pools right now.</p>}
        </div>
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
        className="glass-card p-5 border border-white/80 overflow-hidden"
      >
        <div className="flex items-center justify-between mb-4 gap-3">
          <div>
            <h3 className="font-bold text-sm text-[#17251F]">Recent Purchases</h3>
            <p className="text-xs text-[#64746B]">Your shop's latest fulfillment transactions</p>
          </div>
          <Link to="/dashboard/shopkeeper/tracking" className="text-xs text-forest-700 font-bold hover:underline">
            Track Deliveries
          </Link>
        </div>
        {loading ? (
          <p className="py-4 text-sm text-gray-500">Loading orders...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[600px]">
              <thead>
                <tr className="border-b border-gray-100 text-left text-[#64746B]">
                  {['Order ID', 'Product', 'Qty', 'Amount', 'Type', 'Status'].map((heading) => (
                    <th key={heading} className="pb-2.5 font-bold uppercase tracking-wider">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100/60">
                {orders.slice(0, 5).map((order, index) => {
                  const quantity = (order.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0) || order.qty || 0;
                  const productName = order.items?.[0]?.productName || order.productName || 'Order';
                  const id = order.orderNumber || order.id || order._id;
                  return (
                    <motion.tr
                      key={id}
                      initial={{ opacity: 0, x: -8 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: index * 0.05 }}
                      className="hover:bg-forest-50/45 transition-colors"
                    >
                      <td className="py-2.5 font-mono text-[#64746B]">{id}</td>
                      <td className="py-2.5 font-bold text-[#17251F]">{productName}</td>
                      <td className="py-2.5 text-[#17251F]">{quantity} units</td>
                      <td className="py-2.5 font-extrabold text-[#17251F]">{formatRupees(order.totalAmount)}</td>
                      <td className="py-2.5"><Badge status={order.orderType || 'individual'} label={order.orderType === 'collective' ? 'Collective' : 'Individual'} /></td>
                      <td className="py-2.5"><Badge status={order.status || 'pending'} /></td>
                    </motion.tr>
                  );
                })}
                {orders.length === 0 && <tr><td colSpan="6" className="py-5 text-center text-gray-500">No purchases are available.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </motion.section>
    </div>
  );
}
