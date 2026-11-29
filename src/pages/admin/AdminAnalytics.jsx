import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ComposedChart, Line,
} from 'recharts';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { dashboardStats } from '../../data/aiInsights';
import { villages as demoVillages } from '../../data/villages';

const VILLAGE_COLORS = ['#174C38', '#2F7655', '#53A263', '#78B683', '#F4B860'];

export default function AdminAnalytics() {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [usingDemo, setUsingDemo] = useState(() => Boolean(currentUser?.isLocalDemo || isLocalDemoActive()));

  useEffect(() => {
    if (currentUser?.isLocalDemo || isLocalDemoActive()) {
      setUsingDemo(true);
      setLoading(false);
      return;
    }
    apiRequest('/admin/reports')
      .then((res) => {
        setReport(res);
        setUsingDemo(false);
      })
      .catch((err) => {
        setReport(null);
        if (isApiUnavailable(err)) setUsingDemo(true);
      })
      .finally(() => setLoading(false));
  }, [currentUser]);

  const villageSavingsData = usingDemo
    ? demoVillages.map(v => ({ name: v.name, savings: v.totalSavings, orders: v.totalOrders }))
    : (report?.villageMetrics || []).map(v => ({ name: v.name, savings: v.totalSavings, orders: v.totalOrders }));

  const categoryShare = usingDemo
    ? [
        { name: 'Cooking Oil', value: 38 },
        { name: 'Rice & Grains', value: 27 },
        { name: 'Pulses', value: 16 },
        { name: 'Dairy', value: 12 },
        { name: 'Personal Care', value: 7 },
      ]
    : (report?.categoryBreakdown || []).map(c => ({ name: c.category, value: c.count }));

  const monthlyData = usingDemo
    ? dashboardStats.admin.platformActivity
    : (report?.monthlyActivity || []);

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h2 className="text-xl font-bold text-gray-900">{t('admin.analyticsReports')}</h2>
        <p className="text-sm text-gray-500">Live collective procurement performance, village savings, and delivery completion metrics</p>
      </motion.div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="font-bold text-gray-900 mb-1">Total Savings Generated Per Village (₹)</h3>
          <p className="text-xs text-gray-500 mb-4">Participating village clusters</p>
          {loading ? (
            <div className="py-12 text-center text-xs text-gray-400">{t('common.loading')}</div>
          ) : villageSavingsData.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-400">{t('common.noData')}</div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={villageSavingsData} layout="vertical" barSize={20}>
                <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64746B' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={88} tick={{ fontSize: 12, fill: '#17251F' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={v => [`₹${v.toLocaleString()}`, 'Community Savings']} />
                <Bar dataKey="savings" radius={[0, 10, 10, 0]}>
                  {villageSavingsData.map((_, i) => (
                    <Cell key={i} fill={VILLAGE_COLORS[i % VILLAGE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card p-5">
          <h3 className="font-bold text-gray-900 mb-1">Catalog Category Distribution</h3>
          <p className="text-xs text-gray-500 mb-2">Active product count by category</p>
          {categoryShare.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-400">{t('common.noData')}</div>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <RadarChart cx="50%" cy="50%" outerRadius="72%" data={categoryShare}>
                <PolarGrid stroke="#d9e8dd" />
                <PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: '#17251F' }} />
                <PolarRadiusAxis angle={30} tick={{ fontSize: 10, fill: '#64746B' }} />
                <Radar name="Products" dataKey="value" stroke="#174C38" strokeWidth={2.5} fill="#53A263" fillOpacity={0.35} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="card p-5">
        <h3 className="font-bold text-gray-900 mb-1">Monthly Procurement Activity</h3>
        <p className="text-xs text-gray-500 mb-4">Order count and total value trends</p>
        {monthlyData.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-400">{t('common.noData')}</div>
        ) : (
          <ResponsiveContainer width="100%" height={230}>
            <ComposedChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="orders" barSize={26} fill="#2F7655" radius={[8, 8, 2, 2]} name="Orders" />
              <Line type="monotone" dataKey={currentUser?.isLocalDemo ? 'users' : 'value'} stroke="#F4B860" strokeWidth={3} name={currentUser?.isLocalDemo ? 'Users' : 'Value (₹)'} />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
