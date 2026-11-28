import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Package, TrendingUp, ShoppingBag, AlertCircle, Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../hooks/useProducts';
import { apiRequest } from '../../lib/api';
import { dashboardStats } from '../../data/aiInsights';
import { StatCard, Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Supplier Dashboard</h2>
          <p className="text-gray-500 text-sm">{currentUser?.company || currentUser?.name}</p>
        </div>
        <Link to="/dashboard/supplier/inventory" className="btn-primary flex items-center gap-2 self-start text-xs">
          Manage Inventory
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
                    <button onClick={() => handleGroupAction(go.id, 'accept')} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1">
                      <Check className="w-3 h-3" /> Accept
                    </button>
                    <button onClick={() => handleGroupAction(go.id, 'reject')} className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1 text-red-600 border-red-200">
                      <X className="w-3 h-3" /> Decline
                    </button>
                  </>
                ) : (
                  <Badge status={go.status} />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
