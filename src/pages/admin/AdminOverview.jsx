import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Users, Package, ShoppingBag, TrendingUp, MapPin, CheckCircle, AlertCircle } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { StatCard, Badge } from '../../components/common/UIComponents';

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
    </div>
  );
}
