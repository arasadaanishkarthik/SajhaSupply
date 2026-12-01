import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { RadialBarChart, RadialBar, PolarAngleAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { Truck, CheckCircle, Clock, MapPin, Navigation } from 'lucide-react';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { loadDemoDeliveries, updateDemoDelivery } from '../../data/deliveries';
import { dashboardStats } from '../../data/aiInsights';
import { StatCard, Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';

const clusterProgressData = [
  { name: 'Rampur Hub', efficiency: 94, fill: '#174C38' },
  { name: 'Shivpur Hub', efficiency: 86, fill: '#2F7655' },
  { name: 'Anandpur Hub', efficiency: 78, fill: '#53A263' },
  { name: 'Devgaon Hub', efficiency: 68, fill: '#F4B860' },
];

const normalizeStatus = (status = '') => status.replaceAll('-', '_');

export default function DeliveryOverview() {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const [myDeliveries, setMyDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingDemoData, setUsingDemoData] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  const loadDeliveries = useCallback(async () => {
    const loadLocal = () => {
      const demoTasks = loadDemoDeliveries();
      setMyDeliveries(demoTasks);
      setUsingDemoData(false);
      setLoadError('');
    };

    if (currentUser?.isLocalDemo || isLocalDemoActive()) {
      loadLocal();
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest('/deliveries');
      setMyDeliveries(Array.isArray(data) ? data : []);
      setUsingDemoData(false);
      setLoadError('');
    } catch (error) {
      if (isApiUnavailable(error)) {
        loadLocal();
      } else {
        setLoadError(error.message || 'Could not load delivery assignments.');
        setMyDeliveries([]);
        setUsingDemoData(false);
      }
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  const pendingCount = myDeliveries.filter((delivery) => ['pending_assignment', 'assigned', 'accepted'].includes(normalizeStatus(delivery.status))).length;
  const transitCount = myDeliveries.filter((delivery) => ['picked_up', 'in_transit'].includes(normalizeStatus(delivery.status))).length;
  const completedCount = myDeliveries.filter((delivery) => normalizeStatus(delivery.status) === 'delivered').length;
  const stats = usingDemoData ? dashboardStats.delivery : {
    totalAssigned: myDeliveries.length,
    pending: pendingCount,
    inTransit: transitCount,
    completed: completedCount,
  };

  const updateDelivery = async (delivery, action) => {
    const id = delivery.id || delivery._id;
    const applyDemo = () => {
      const nextStatus = action === 'accept' ? 'accepted' : action;
      updateDemoDelivery(id, { status: nextStatus });
      toast.success('Delivery status updated.');
      loadDeliveries();
    };

    if (isLocalDemoActive() || currentUser?.isLocalDemo) {
      applyDemo();
      return;
    }

    setUpdatingId(id);
    try {
      if (action === 'accept') {
        await apiRequest(`/deliveries/${id}/respond`, { method: 'POST', body: { action: 'accept' } });
      } else {
        await apiRequest(`/deliveries/${id}/status`, { method: 'PATCH', body: { status: action } });
      }
      toast.success('Delivery status updated.');
      await loadDeliveries();
    } catch (error) {
      if (isApiUnavailable(error)) {
        applyDemo();
      } else {
        toast.error(error.message || 'Could not update delivery status.');
      }
    } finally {
      setUpdatingId('');
    }
  };

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h2 className="text-2xl font-bold text-gray-900">{t('delivery.dashboardTitle', 'Delivery Dashboard')}</h2>
        <p className="text-gray-500 text-sm">{t('delivery.dashboardSub', 'Manage assigned deliveries, pickups, and hub dispatches')}</p>
      </motion.div>

      {usingDemoData && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Showing local delivery previews. These records are not live assignments and cannot be updated.
          {loadError && <span className="block mt-1">{loadError}</span>}
        </div>
      )}
      {!usingDemoData && loadError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Total Tasks" value={stats.totalAssigned} icon={Truck} color="forest" variant="glide" index={0} />
        <StatCard title="Awaiting Pickup" value={stats.pending} icon={Clock} color="amber" variant="harvest" index={1} />
        <StatCard title="In Transit" value={stats.inTransit} icon={Navigation} color="blue" variant="ripple" index={2} />
        <StatCard title="Completed" value={stats.completed} icon={CheckCircle} color="purple" variant="bloom" index={3} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
          whileHover={{ y: -2 }}
          className="card p-5"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h3 className="font-bold text-gray-900">Village Cluster Delivery Efficiency</h3>
              <p className="text-xs text-gray-500">Illustrative route-planning visualization</p>
            </div>
            <span className="badge bg-amber-50 text-amber-800 border border-amber-200">Sample data</span>
          </div>
          <div className="grid sm:grid-cols-5 items-center gap-2">
            <div className="sm:col-span-3">
              <ResponsiveContainer width="100%" height={210}>
                <RadialBarChart cx="50%" cy="50%" innerRadius="28%" outerRadius="95%" barSize={14} data={clusterProgressData} startAngle={180} endAngle={-180}>
                  <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                  <RadialBar background={{ fill: '#edf4ef' }} clockWise dataKey="efficiency" cornerRadius={10} animationDuration={1200} />
                  <Tooltip formatter={(value) => [`${value}% on-time`, 'Sample efficiency']} />
                </RadialBarChart>
              </ResponsiveContainer>
            </div>
            <div className="sm:col-span-2 space-y-2">
              {clusterProgressData.map((hub) => (
                <div key={hub.name} className="flex items-center justify-between px-3 py-2 rounded-xl bg-page border border-forest-100/70 text-xs">
                  <span className="flex items-center gap-2 font-medium text-gray-700">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: hub.fill }} />
                    {hub.name}
                  </span>
                  <span className="font-bold text-gray-900">{hub.efficiency}%</span>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          whileHover={{ y: -2 }}
          className="card p-5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-bold text-gray-900">Route Corridor Preview</h3>
              <p className="text-xs text-gray-500">Illustrative village-cluster dispatch route</p>
            </div>
            <span className="badge bg-amber-50 text-amber-800 border border-amber-200">Not live tracking</span>
          </div>
          <div className="relative bg-gradient-to-br from-emerald-50/80 via-page to-amber-50/50 rounded-2xl h-[196px] border border-forest-100 p-4 flex flex-col justify-between overflow-hidden">
            <svg viewBox="0 0 400 90" className="w-full h-24 overflow-visible" aria-hidden="true">
              <path d="M 24 62 Q 115 15, 200 50 T 376 32" fill="none" stroke="#C5DFC9" strokeWidth="5" strokeLinecap="round" />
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
              {[{ cx: 24, cy: 62, label: 'Hub' }, { cx: 140, cy: 34, label: 'Rampur' }, { cx: 260, cy: 52, label: 'Shivpur' }, { cx: 376, cy: 32, label: 'Devgaon' }].map((point) => (
                <g key={point.label}>
                  <circle cx={point.cx} cy={point.cy} r="9" fill="#53A263" fillOpacity="0.18" />
                  <circle cx={point.cx} cy={point.cy} r="5" fill="#174C38" stroke="#fff" strokeWidth="2" />
                </g>
              ))}
            </svg>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-forest-800">
                <Truck className="w-4 h-4 text-forest-600" />
                Consolidated Cluster Dispatch
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Rampur', 'Shivpur', 'Anandpur', 'Devgaon'].map((village) => (
                  <span key={village} className="text-[11px] bg-white text-forest-700 border border-forest-200 px-2 py-0.5 rounded-full font-medium">{village}</span>
                ))}
              </div>
            </div>
          </div>
        </motion.section>
      </div>

      <section className="space-y-4">
        <h3 className="font-bold text-gray-900">Active & Recent Assignments</h3>
        {loading ? (
          <div className="card p-6 text-sm text-gray-500">Loading delivery assignments...</div>
        ) : myDeliveries.length === 0 ? (
          <div className="card p-6 text-sm text-gray-500">No delivery assignments are available.</div>
        ) : myDeliveries.slice(0, 6).map((delivery, index) => {
          const id = delivery.id || delivery._id;
          const status = normalizeStatus(delivery.status);
          const timeline = Array.isArray(delivery.timeline) ? delivery.timeline : [];
          const updateAction = status === 'assigned'
            ? { action: 'accept', label: 'Accept Assignment' }
            : status === 'accepted'
              ? { action: 'picked_up', label: 'Mark Picked Up' }
              : status === 'picked_up'
                ? { action: 'in_transit', label: 'Start Transit' }
                : status === 'in_transit'
                  ? { action: 'delivered', label: 'Mark Delivered' }
                  : null;

          return (
            <motion.article
              key={id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              whileHover={{ y: -2 }}
              className="card p-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
                <div>
                  <div className="font-bold text-gray-900">{delivery.productSummary || delivery.productName || 'Delivery task'}</div>
                  <div className="text-sm text-gray-500">{delivery.taskCode || delivery.orderNumber || id} · {delivery.totalUnits ?? delivery.qty ?? '—'} units · {(delivery.deliveryMode || 'individual').replaceAll('_', ' ')}</div>
                </div>
                <Badge status={status.replaceAll('_', '-')} label={status.replaceAll('_', ' ')} />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="flex items-start gap-2 p-3 bg-page rounded-xl">
                  <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-gray-500 font-medium">Pickup</div>
                    <div className="text-sm text-gray-800">{delivery.pickupLocation || delivery.pickupAddress || 'Not specified'}</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 p-3 bg-page rounded-xl">
                  <MapPin className="w-4 h-4 text-forest-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-gray-500 font-medium">Drop Hub</div>
                    <div className="text-sm text-gray-800">{delivery.dropLocation || delivery.dropAddress || 'Not specified'}</div>
                  </div>
                </div>
              </div>

              {(delivery.distance || delivery.expectedDelivery || timeline.length > 0) && (
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mt-4">
                  <div className="flex gap-4 text-xs text-gray-500">
                    {delivery.distance && <span>Distance: {delivery.distance}</span>}
                    {delivery.expectedDelivery && <span>Expected: {delivery.expectedDelivery}</span>}
                  </div>
                  {timeline.length > 0 && (
                    <div className="flex items-center gap-1" aria-label="Delivery progress">
                      {timeline.map((step, stepIndex) => (
                        <div key={`${step.status}-${stepIndex}`} className="flex items-center">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center ${step.done ? 'bg-forest-600' : 'bg-gray-200'}`}>
                            <span className={`text-xs ${step.done ? 'text-white' : 'text-gray-500'}`}>{stepIndex + 1}</span>
                          </div>
                          {stepIndex < timeline.length - 1 && <div className={`w-4 h-0.5 ${step.done && timeline[stepIndex + 1].done ? 'bg-forest-600' : 'bg-gray-200'}`} />}
                        </div>
                      ))}
                    </div>
                  )}
                  {!usingDemoData && updateAction && (
                    <button
                      disabled={updatingId === id}
                      onClick={() => updateDelivery(delivery, updateAction.action)}
                      className="btn-primary flex items-center gap-1 text-xs py-1.5 disabled:opacity-50"
                    >
                      <Truck className="w-3 h-3" />
                      {updatingId === id ? 'Updating...' : updateAction.label}
                    </button>
                  )}
                  {usingDemoData && <span className="text-[11px] text-gray-500">Preview only</span>}
                </div>
              )}
            </motion.article>
          );
        })}
      </section>
    </div>
  );
}
