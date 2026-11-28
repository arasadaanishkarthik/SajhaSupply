import { motion } from 'framer-motion';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ComposedChart, Line
} from 'recharts';
import { dashboardStats } from '../../data/aiInsights';
import { villages } from '../../data/villages';

const VILLAGE_COLORS = ['#174C38', '#2F7655', '#53A263', '#78B683', '#F4B860'];

export default function AdminAnalytics() {
  const stats = dashboardStats.admin;

  const villageSavingsData = villages.map(v => ({
    name: v.name,
    savings: v.totalSavings,
    orders: v.totalOrders,
  }));

  const categoryShare = [
    { name: 'Cooking Oil', value: 38 },
    { name: 'Rice & Grains', value: 27 },
    { name: 'Pulses', value: 16 },
    { name: 'Dairy', value: 12 },
    { name: 'Personal Care', value: 7 },
  ];

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h2 className="text-xl font-bold text-gray-900">Platform Analytics & Intelligence</h2>
        <p className="text-sm text-gray-500">Deep-dive into collective bargaining impact, economic savings generated, and demand shifts</p>
      </motion.div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Horizontal Rounded Bar Chart */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          whileHover={{ y: -2 }}
          className="card p-5"
        >
          <h3 className="font-bold text-gray-900 mb-1">Total Savings Generated Per Village (₹)</h3>
          <p className="text-xs text-gray-500 mb-4">Horizontal comparison across participating clusters</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={villageSavingsData} layout="vertical" barSize={20}>
              <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#64746B' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
              <YAxis type="category" dataKey="name" width={88} tick={{ fontSize: 12, fill: '#17251F' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid #d9e8dd', fontSize: '12px' }}
                formatter={v => [`₹${v.toLocaleString()}`, 'Community Savings']}
              />
              <Bar dataKey="savings" radius={[0, 10, 10, 0]} animationDuration={1250} animationEasing="ease-out">
                {villageSavingsData.map((_, i) => (
                  <Cell key={i} fill={VILLAGE_COLORS[i % VILLAGE_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Hexagonal Radar Chart */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.18 }}
          whileHover={{ y: -2 }}
          className="card p-5"
        >
          <h3 className="font-bold text-gray-900 mb-1">Category Demand Balance</h3>
          <p className="text-xs text-gray-500 mb-2">Share (%) across primary rural FMCG categories</p>
          <ResponsiveContainer width="100%" height={250}>
            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={categoryShare}>
              <PolarGrid stroke="#d9e8dd" />
              <PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: '#17251F' }} />
              <PolarRadiusAxis angle={30} domain={[0, 45]} tick={{ fontSize: 10, fill: '#64746B' }} />
              <Radar
                name="Category Share (%)"
                dataKey="value"
                stroke="#174C38"
                strokeWidth={2.5}
                fill="#53A263"
                fillOpacity={0.35}
                animationDuration={1450}
                animationEasing="ease-out"
              />
              <Tooltip
                contentStyle={{ background: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid #d9e8dd', fontSize: '12px' }}
                formatter={v => [`${v}%`, 'Order Share']}
              />
            </RadarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Stepped / Composed Growth Chart */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="card p-5"
      >
        <h3 className="font-bold text-gray-900 mb-1">Monthly Platform Growth: User Base vs Collective Orders</h3>
        <p className="text-xs text-gray-500 mb-4">Combined bar & stepped trendline growth trajectory</p>
        <ResponsiveContainer width="100%" height={230}>
          <ComposedChart data={stats.platformActivity}>
            <CartesianGrid strokeDasharray="3 3" stroke="#edf2ee" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 12, fill: '#64746B' }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ background: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid #d9e8dd', fontSize: '12px' }}
            />
            <Bar dataKey="orders" barSize={26} fill="#2F7655" radius={[8, 8, 2, 2]} name="Total Orders" animationDuration={1200} />
            <Line
              type="monotone"
              dataKey="users"
              stroke="#F4B860"
              strokeWidth={3}
              dot={{ fill: '#F4B860', stroke: '#fff', strokeWidth: 2, r: 5 }}
              name="Registered Users"
              animationDuration={1500}
              animationBegin={250}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </motion.div>
    </div>
  );
}
