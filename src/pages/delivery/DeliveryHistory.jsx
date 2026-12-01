import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2 } from 'lucide-react';
import { apiRequest, isApiUnavailable, isLocalDemoActive, resolveMediaUrl } from '../../lib/api';
import { loadDemoDeliveries } from '../../data/deliveries';

export default function DeliveryHistory() {
  const { t } = useTranslation();
  const [completed, setCompleted] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadLocal = () => {
      setCompleted(loadDemoDeliveries().filter(d => d.status === 'delivered'));
    };

    if (isLocalDemoActive()) {
      loadLocal();
      setLoading(false);
      return;
    }

    apiRequest('/deliveries?status=delivered')
      .then(data => setCompleted(Array.isArray(data) ? data : []))
      .catch((err) => {
        if (isApiUnavailable(err)) loadLocal();
        else setCompleted([]);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{t('delivery.historyTitle', 'Delivery Fulfillment History')}</h2>
        <p className="text-sm text-gray-500">{t('delivery.historySub', 'Completed village deliveries with proof of delivery records')}</p>
      </div>

      {loading ? (
        <div className="card p-6 text-sm text-gray-500">{t('delivery.loadingHistory', 'Loading delivery history...')}</div>
      ) : completed.length === 0 ? (
        <div className="card p-6 text-sm text-gray-500">{t('delivery.noHistory', 'No completed deliveries yet.')}</div>
      ) : (
        <div className="grid gap-3">
          {completed.map(del => (
            <div key={del.id} className="card p-4 hover:border-forest-200 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-green-50 text-green-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-sm text-gray-900">{del.productSummary} ({del.totalUnits} units)</div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      Delivered to: <strong>{del.dropLocation}</strong> · Recipient: {del.proofOfDelivery?.recipientName || 'Confirmed'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                  {del.proofOfDelivery?.photoUrl && (
                    <img src={resolveMediaUrl(del.proofOfDelivery.photoUrl)} alt="POD" className="w-10 h-10 rounded-lg object-cover border" />
                  )}
                  <span className="badge bg-green-100 text-green-800">Verified Drop</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
