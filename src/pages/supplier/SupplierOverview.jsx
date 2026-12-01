import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Package, ShoppingBag, TrendingUp, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../hooks/useProducts';
import { apiRequest } from '../../lib/api';
import { dashboardStats } from '../../data/aiInsights';
import { groupOrders as demoGroupOrders } from '../../data/groupOrders';
import { orders as demoOrders } from '../../data/orders';
import { products as demoProducts } from '../../data/products';
import { Badge, StatCard } from '../../components/common/UIComponents';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';

const COLORS = ['#174C38', '#2F7655', '#F4B860', '#6B7280'];
const formatRupees = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export default function SupplierOverview() {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const {
    products: apiProducts,
    loading: productsLoading,
    error: productError,
  } = useProducts({ mine: true });
  const [orders, setOrders] = useState([]);
  const [bulkRequests, setBulkRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [orderSource, setOrderSource] = useState('api');
  const [groupSource, setGroupSource] = useState('api');
  const [apiError, setApiError] = useState('');
  const [activeSlice, setActiveSlice] = useState(null);

  const loadSupplierData = useCallback(async () => {
    if (currentUser?.isLocalDemo) {
      const demoSupplierId = currentUser.supplierId || 's2';
      setOrders(demoOrders.filter((order) => order.supplierId === demoSupplierId));
      setBulkRequests(demoGroupOrders.filter((group) => group.supplierId === demoSupplierId));
      setOrderSource('demo');
      setGroupSource('demo');
      setApiError('Local demo mode is using sample supplier orders and collective requests.');
      setLoading(false);
      return;
    }

    const [orderResult, groupResult] = await Promise.allSettled([
      apiRequest('/orders'),
      apiRequest('/group-orders?mine=true'),
    ]);

    let errors = [];
    if (orderResult.status === 'fulfilled' && Array.isArray(orderResult.value)) {
      setOrders(orderResult.value);
      setOrderSource('api');
    } else {
      const error = orderResult.status === 'rejected' ? orderResult.reason : null;
      errors.push(error?.message || 'Supplier orders could not be loaded.');
      setOrderSource('unavailable');
      setOrders([]);
    }

    if (groupResult.status === 'fulfilled' && Array.isArray(groupResult.value)) {
      setBulkRequests(groupResult.value);
      setGroupSource('api');
    } else {
      const error = groupResult.status === 'rejected' ? groupResult.reason : null;
      errors.push(error?.message || 'Collective requests could not be loaded.');
      setGroupSource('unavailable');
      setBulkRequests([]);
    }

    setApiError(errors.join(' '));
    setLoading(false);
  }, [currentUser]);

  useEffect(() => {
    loadSupplierData();
  }, [loadSupplierData]);

  const supplierId = currentUser?.supplierId || (currentUser?.isLocalDemo ? 's2' : null);
  const localProducts = useMemo(
    () => demoProducts.filter((product) => product.supplierId === supplierId),
    [supplierId],
  );
  const myProducts = apiProducts.length
    ? apiProducts
    : productError && currentUser?.isLocalDemo
      ? localProducts
      : [];
  const productSource = apiProducts.length
    ? 'api'
    : productError
      ? currentUser?.isLocalDemo ? 'demo' : 'unavailable'
      : 'api';
  const totalRevenue = orders
    .filter((order) => !['rejected', 'cancelled'].includes(order.status))
    .reduce((sum, order) => sum + Number(order.subtotalAmount ?? order.totalAmount ?? 0), 0);
  const openRequests = bulkRequests.filter((group) => ['active', 'target_achieved'].includes(group.status));
  const revenueByMonth = dashboardStats.supplier.revenueByMonth;
  const categoryData = dashboardStats.supplier.ordersByCategory;

  const handleGroupAction = async (id, action) => {
    setLoading(true);
    try {
      await apiRequest(`/group-orders/${id}/supplier-action`, {
        method: 'POST',
        body: { action },
      });
      toast.success(action === 'accept' ? 'Collective order confirmed!' : 'Collective order declined');
      await loadSupplierData();
    } catch (error) {
      toast.error(error.message || 'Could not update the collective order.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{t('supplier.dashboardTitle', 'Supplier Dashboard')}</h2>
          <p className="text-gray-500 text-sm">{currentUser?.company || currentUser?.name}</p>
        </div>
        <Link to="/dashboard/supplier/inventory" className="btn-primary flex items-center gap-2 self-start text-xs">
          {t('supplier.manageInventory', 'Manage Inventory')}
        </Link>
      </motion.div>

      <div className="flex flex-wrap gap-2 text-[11px]">
        <span className="badge border border-gray-200 bg-white text-gray-600">{t('supplier.productsLabel', 'Products')}: {productSource === 'api' ? 'API' : productSource === 'demo' ? t('common.demoPreview', 'Demo preview') : t('common.unavailable', 'Unavailable')}</span>
        <span className="badge border border-gray-200 bg-white text-gray-600">{t('shopkeeper.ordersSource', 'Orders')}: {orderSource === 'api' ? 'API' : orderSource === 'demo' ? t('common.demoPreview', 'Demo preview') : t('common.unavailable', 'Unavailable')}</span>
        <span className="badge border border-gray-200 bg-white text-gray-600">{t('supplier.collectiveRequestsLabel', 'Collective requests')}: {groupSource === 'api' ? 'API' : groupSource === 'demo' ? t('common.demoPreview', 'Demo preview') : t('common.unavailable', 'Unavailable')}</span>
      </div>
      {(apiError || productError) && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {apiError || productError}
          <span className="block mt-1">{t('supplier.demoDisclaimer', 'Demo fixtures are labeled above and are not live supplier records.')}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('supplier.totalProducts', 'Total Products')} value={myProducts.length} icon={Package} color="forest" variant="bloom" index={0} />
        <StatCard title={t('supplier.ordersReceived', 'Orders Received')} value={orders.length} icon={ShoppingBag} color="blue" variant="wave" index={1} />
        <StatCard title={t('supplier.openBulkPools', 'Open Bulk Pools')} value={openRequests.length} icon={Package} color="amber" variant="harvest" index={2} />
        <StatCard title={t('supplier.grossOrderValue', 'Gross Order Value')} value={formatRupees(totalRevenue)} icon={TrendingUp} color="purple" variant="sprout" index={3} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
          whileHover={{ y: -2 }}
          className="card p-5"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-bold text-gray-900">{t('supplier.monthlyRevenueTitle', 'Monthly Revenue Wave (₹)')}</h3>
              <p className="text-xs text-gray-500">{t('supplier.monthlyRevenueSub', 'Sample trend until live reporting is available')}</p>
            </div>
            <span className="badge bg-amber-50 text-amber-800 border border-amber-200">{t('supplier.demoTrend', 'Demo trend')}</span>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={revenueByMonth}>
              <defs>
                <linearGradient id="supplierRevWave" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2F7655" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#9FCBA6" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}K`} />
              <Tooltip formatter={(value) => [formatRupees(value), 'Sample revenue']} />
              <Area type="natural" dataKey="revenue" stroke="#174C38" strokeWidth={3} fill="url(#supplierRevWave)" animationDuration={1200} />
            </AreaChart>
          </ResponsiveContainer>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          whileHover={{ y: -2 }}
          className="card p-5"
        >
          <h3 className="font-bold text-gray-900 mb-1">Orders by Category</h3>
          <p className="text-xs text-gray-500 mb-3">Sample category distribution</p>
          <div className="flex items-center justify-center">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="orders"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={4}
                  cornerRadius={6}
                  onMouseEnter={(_, index) => setActiveSlice(index)}
                  onMouseLeave={() => setActiveSlice(null)}
                >
                  {categoryData.map((item, index) => (
                    <Cell key={item.category} fill={COLORS[index % COLORS.length]} opacity={activeSlice === null || activeSlice === index ? 1 : 0.45} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 justify-center">
            {categoryData.map((category, index) => (
              <span key={category.category} className="flex items-center gap-1.5 text-xs text-gray-700 px-2.5 py-1 rounded-full bg-forest-50/50 border border-forest-100">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                {category.category}
              </span>
            ))}
          </div>
        </motion.section>
      </div>

      <section className="card p-5">
        <h3 className="font-bold text-gray-900 mb-4">Incoming Bulk Requests</h3>
        {loading ? (
          <p className="text-sm text-gray-500">Loading collective requests...</p>
        ) : bulkRequests.length === 0 ? (
          <p className="text-sm text-gray-500">No collective requests are available.</p>
        ) : (
          <div className="space-y-3">
            {bulkRequests.slice(0, 6).map((group) => (
              <div key={group.id || group._id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-page rounded-xl border border-gray-100">
                <div>
                  <div className="font-semibold text-sm text-gray-900">{group.productName} · {group.productVariant}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{(group.villages || []).length} villages · {group.currentQty}/{group.targetQty} units</div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-right mr-2">
                    <div className="text-xs text-gray-500">Bulk Price</div>
                    <div className="font-bold text-forest-600">{formatRupees(group.effectiveBulkPrice ?? group.bulkPrice)}</div>
                  </div>
                  {['active', 'target_achieved'].includes(group.status) && groupSource === 'api' ? (
                    <>
                      <button onClick={() => handleGroupAction(group.id || group._id, 'accept')} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1">
                        <Check className="w-3 h-3" /> Accept
                      </button>
                      <button onClick={() => handleGroupAction(group.id || group._id, 'reject')} className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1 text-red-600 border-red-200">
                        <X className="w-3 h-3" /> Decline
                      </button>
                    </>
                  ) : (
                    <Badge status={group.status} label={groupSource === 'demo' ? `${group.status} · preview` : undefined} />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="font-bold text-gray-900">My Products</h3>
          <Link to="/dashboard/supplier/inventory" className="text-xs text-forest-700 font-bold hover:underline">Manage inventory</Link>
        </div>
        {productsLoading ? (
          <p className="text-sm text-gray-500">Loading products...</p>
        ) : myProducts.length === 0 ? (
          <p className="text-sm text-gray-500">No supplier products are available.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="border-b border-gray-100 text-left">
                  {['Product', 'Category', 'Unit Price', 'Bulk Price', 'Stock'].map((heading) => (
                    <th key={heading} className="pb-2 text-xs font-semibold text-gray-500 pr-4">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {myProducts.map((product) => (
                  <tr key={product.id || product._id}>
                    <td className="py-2.5 font-medium text-gray-800 pr-4">{product.name || product.productName} <span className="text-xs text-gray-400">{product.variant}</span></td>
                    <td className="py-2.5 text-gray-500 pr-4">{product.category}</td>
                    <td className="py-2.5 font-semibold pr-4">{formatRupees(product.unitPrice)}</td>
                    <td className="py-2.5 text-forest-600 font-semibold pr-4">{formatRupees(product.bulkPrice)}</td>
                    <td className="py-2.5">{product.stock ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {productSource === 'demo' && <p className="text-[11px] text-gray-500 mt-3">Product rows are local preview fixtures; use Manage Inventory to update live records.</p>}
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="font-bold text-gray-900">Revenue by Month</h3>
          <span className="badge bg-amber-50 text-amber-800 border border-amber-200">Sample data</span>
        </div>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={revenueByMonth}>
            <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} tickFormatter={(value) => `${Math.round(value / 1000)}K`} />
            <Tooltip formatter={(value) => [formatRupees(value), 'Sample revenue']} />
            <Bar dataKey="revenue" fill="#174C38" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </section>
    </div>
  );
}
