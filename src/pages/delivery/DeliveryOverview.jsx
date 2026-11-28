import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
<<<<<<< HEAD
import { Truck, CheckCircle, Clock, MapPin, Navigation } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { StatCard, Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';

=======
import { RadialBarChart, RadialBar, PolarAngleAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { Truck, CheckCircle, Clock, MapPin, Navigation } from 'lucide-react';
import { deliveries } from '../../data/deliveries';
import { dashboardStats } from '../../data/aiInsights';
import { StatCard, Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';

const stats = dashboardStats.delivery;

const clusterProgressData = [
  { name: 'Rampur Hub', efficiency: 94, fill: '#174C38' },
  { name: 'Shivpur Hub', efficiency: 86, fill: '#2F7655' },
  { name: 'Anandpur Hub', efficiency: 78, fill: '#53A263' },
  { name: 'Devgaon Hub', efficiency: 68, fill: '#F4B860' },
];

>>>>>>> origin/main
export default function DeliveryOverview() {
  const [myDeliveries, setMyDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDeliveries = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/deliveries');
      setMyDeliveries(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Could not load deliveries');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  const pendingCount = myDeliveries.filter(d => ['pending_assignment', 'assigned', 'accepted'].includes(d.status)).length;
  const transitCount = myDeliveries.filter(d => ['picked_up', 'in_transit'].includes(d.status)).length;
  const completedCount = myDeliveries.filter(d => d.status === 'delivered').length;

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h2 className="text-2xl font-bold text-gray-900">Delivery Dashboard</h2>
<<<<<<< HEAD
        <p className="text-gray-500 text-sm">Manage your assigned deliveries, pickups, and hub dispatches</p>
      </div>
=======
        <p className="text-gray-500 text-sm">Manage your assigned deliveries and optimized village cluster routes</p>
      </motion.div>
>>>>>>> origin/main

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
<<<<<<< HEAD
        <StatCard title="Total Tasks" value={myDeliveries.length} icon={Truck} color="forest" />
        <StatCard title="Awaiting Pickup" value={pendingCount} icon={Clock} color="amber" />
        <StatCard title="In Transit" value={transitCount} icon={Navigation} color="blue" />
        <StatCard title="Completed" value={completedCount} icon={CheckCircle} color="purple" />
=======
        <StatCard title="Total Assigned" value={stats.totalAssigned} icon={Truck} color="forest" variant="glide" index={0} />
        <StatCard title="Pending" value={stats.pending} icon={Clock} color="amber" variant="harvest" index={1} />
        <StatCard title="In Transit" value={stats.inTransit} icon={Navigation} color="blue" variant="ripple" index={2} />
        <StatCard title="Completed" value={stats.completed} icon={CheckCircle} color="purple" variant="bloom" index={3} />
      </div>

      {/* Delivery Unique Visualizations: Radial Efficiency Rings + Animated Route Horizon */}
      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
          whileHover={{ y: -2 }}
          className="card p-5"
        >
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="font-bold text-gray-900">Village Cluster Delivery Efficiency</h3>
              <p className="text-xs text-gray-500">On-time route completion across rural hubs</p>
            </div>
            <span className="badge bg-emerald-50 text-forest-700 border border-emerald-200">Avg 82%</span>
          </div>
          <div className="grid sm:grid-cols-5 items-center gap-2">
            <div className="sm:col-span-3">
              <ResponsiveContainer width="100%" height={210}>
                <RadialBarChart
                  cx="50%"
                  cy="50%"
                  innerRadius="28%"
                  outerRadius="95%"
                  barSize={14}
                  data={clusterProgressData}
                  startAngle={180}
                  endAngle={-180}
                >
                  <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                  <RadialBar
                    background={{ fill: '#edf4ef' }}
                    clockWise
                    dataKey="efficiency"
                    cornerRadius={10}
                    animationDuration={1450}
                    animationEasing="ease-out"
                  />
                  <Tooltip
                    contentStyle={{ background: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid #d9e8dd', fontSize: '12px' }}
                    formatter={(v) => [`${v}% On-Time`, 'Efficiency']}
                  />
                </RadialBarChart>
              </ResponsiveContainer>
            </div>
            <div className="sm:col-span-2 space-y-2">
              {clusterProgressData.map((hub, idx) => (
                <motion.div
                  key={hub.name}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + idx * 0.07 }}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-page border border-forest-100/70 text-xs"
                >
                  <span className="flex items-center gap-2 font-medium text-gray-700">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: hub.fill }} />
                    {hub.name}
                  </span>
                  <span className="font-bold text-gray-900">{hub.efficiency}%</span>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Animated Route Horizon Map */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          whileHover={{ y: -2 }}
          className="card p-5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-bold text-gray-900">Active Route Corridor</h3>
              <p className="text-xs text-gray-500">Lucknow Warehouse → 4 Village Clusters (82 km)</p>
            </div>
            <span className="badge bg-amber-50 text-amber-800 border border-amber-200">Live Route</span>
          </div>

          <div className="relative bg-gradient-to-br from-emerald-50/80 via-page to-amber-50/50 rounded-2xl h-[196px] border border-forest-100 p-4 flex flex-col justify-between overflow-hidden">
            {/* Animated curved route SVG with gliding pulse */}
            <svg viewBox="0 0 400 90" className="w-full h-24 overflow-visible" aria-hidden="true">
              <path
                d="M 24 62 Q 115 15, 200 50 T 376 32"
                fill="none"
                stroke="#C5DFC9"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <motion.path
                d="M 24 62 Q 115 15, 200 50 T 376 32"
                fill="none"
                stroke="#174C38"
                strokeWidth="3"
                strokeDasharray="8 8"
                strokeLinecap="round"
                animate={{ strokeDashoffset: [0, -32] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
              />
              {[
                { cx: 24, cy: 62, label: 'Hub' },
                { cx: 140, cy: 34, label: 'Rampur' },
                { cx: 260, cy: 52, label: 'Shivpur' },
                { cx: 376, cy: 32, label: 'Devgaon' },
              ].map((pt, idx) => (
                <g key={pt.label}>
                  <motion.circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r="10"
                    fill="#53A263"
                    fillOpacity="0.18"
                    animate={{ scale: [1, 1.4, 1], opacity: [0.5, 0.15, 0.5] }}
                    transition={{ duration: 2.5, delay: idx * 0.4, repeat: Infinity }}
                  />
                  <circle cx={pt.cx} cy={pt.cy} r="5" fill="#174C38" stroke="#fff" strokeWidth="2" />
                </g>
              ))}
            </svg>

            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-forest-800">
                <motion.span
                  animate={{ x: [0, 6, 0] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-flex"
                >
                  <Truck className="w-4 h-4 text-forest-600" />
                </motion.span>
                <span>Consolidated Cluster Dispatch</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Rampur', 'Shivpur', 'Anandpur', 'Devgaon'].map(v => (
                  <span key={v} className="text-[11px] bg-white text-forest-700 border border-forest-200 px-2 py-0.5 rounded-full font-medium shadow-2xs">{v}</span>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
>>>>>>> origin/main
      </div>

      <div className="space-y-4">
        <h3 className="font-bold text-gray-900">Active & Recent Assignments</h3>
        {loading ? (
          <div className="card p-6 text-sm text-gray-500">Loading delivery assignments...</div>
        ) : myDeliveries.slice(0, 6).map((del, i) => (
          <motion.div
            key={del.id}
<<<<<<< HEAD
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
=======
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.06 }}
            whileHover={{ y: -2 }}
>>>>>>> origin/main
            className="card p-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
              <div>
                <div className="font-bold text-gray-900">{del.productSummary}</div>
                <div className="text-sm text-gray-500">{del.taskCode} · {del.totalUnits} units · {(del.deliveryMode || 'individual').replace('_', ' ')}</div>
              </div>
              <Badge status={del.status} label={del.status.replace('_', ' ')} />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="flex items-start gap-2 p-3 bg-page rounded-xl">
                <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs text-gray-500 font-medium">Pickup</div>
                  <div className="text-sm text-gray-800">{del.pickupLocation}</div>
                </div>
              </div>
              <div className="flex items-start gap-2 p-3 bg-page rounded-xl">
                <MapPin className="w-4 h-4 text-forest-600 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs text-gray-500 font-medium">Drop Hub</div>
                  <div className="text-sm text-gray-800">{del.dropLocation}</div>
                </div>
              </div>
            </div>
<<<<<<< HEAD
=======

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex gap-4 text-xs text-gray-500">
                <span>Distance: {del.distance}</span>
                <span>Est. Time: {del.estimatedTime}</span>
              </div>

              {/* Timeline */}
              <div className="flex items-center gap-1">
                {del.timeline.map((step, si) => (
                  <div key={si} className="flex items-center">
                    <motion.div
                      whileHover={{ scale: 1.15 }}
                      className={`w-6 h-6 rounded-full flex items-center justify-center ${step.done ? 'bg-forest-600' : 'bg-gray-200'}`}
                    >
                      <span className="text-white text-xs">{si + 1}</span>
                    </motion.div>
                    {si < del.timeline.length - 1 && <div className={`w-4 h-0.5 ${step.done && del.timeline[si + 1].done ? 'bg-forest-600' : 'bg-gray-200'}`} />}
                  </div>
                ))}
              </div>

              {/* Update Status */}
              {del.status !== 'delivered' && del.status !== 'pending-assignment' && (
                <div className="flex gap-2">
                  {del.status === 'assigned' && (
                    <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => updateStatus(del.id, 'in-transit')} className="btn-primary flex items-center gap-1 text-xs py-1.5">
                      <Truck className="w-3 h-3" /> Start Pickup
                    </motion.button>
                  )}
                  {del.status === 'in-transit' && (
                    <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => updateStatus(del.id, 'delivered')} className="btn-primary flex items-center gap-1 text-xs py-1.5 bg-green-600 hover:bg-green-700">
                      <CheckCircle className="w-3 h-3" /> Mark Delivered
                    </motion.button>
                  )}
                </div>
              )}
              {del.status === 'delivered' && (
                <span className="text-xs text-green-600 font-semibold flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" /> Delivered on {del.deliveryDate}
                </span>
              )}
            </div>
>>>>>>> origin/main
          </motion.div>
        ))}
      </div>
    </div>
  );
}
