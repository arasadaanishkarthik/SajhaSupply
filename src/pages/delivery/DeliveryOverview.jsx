import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Truck, CheckCircle, Clock, MapPin, Navigation } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { StatCard, Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';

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
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Delivery Dashboard</h2>
        <p className="text-gray-500 text-sm">Manage your assigned deliveries, pickups, and hub dispatches</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Total Tasks" value={myDeliveries.length} icon={Truck} color="forest" />
        <StatCard title="Awaiting Pickup" value={pendingCount} icon={Clock} color="amber" />
        <StatCard title="In Transit" value={transitCount} icon={Navigation} color="blue" />
        <StatCard title="Completed" value={completedCount} icon={CheckCircle} color="purple" />
      </div>

      <div className="space-y-4">
        <h3 className="font-bold text-gray-900">Active & Recent Assignments</h3>
        {loading ? (
          <div className="card p-6 text-sm text-gray-500">Loading delivery assignments...</div>
        ) : myDeliveries.slice(0, 6).map((del, i) => (
          <motion.div
            key={del.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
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
          </motion.div>
        ))}
      </div>
    </div>
  );
}
