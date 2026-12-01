import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, MapPin, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../lib/api';

export default function CollectiveSellingPage() {
  const { t } = useTranslation();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/collective-requests')
      .then((res) => setRequests(Array.isArray(res) ? res : res?.data || []))
      .catch(() => setRequests([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF9F5] pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="bg-[#31572C] text-white rounded-3xl p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-block text-xs font-bold uppercase tracking-wider bg-[#ECF39E] text-[#31572C] px-3 py-1 rounded-full">
              {t('collectiveSelling.badge', 'Collective Rural Selling')}
            </span>
            <h1 className="text-3xl font-bold">{t('collectiveSelling.title', 'Pool Small Harvests to Fulfil Bulk Orders')}</h1>
            <p className="text-sm text-white/85">
              {t('collectiveSelling.subtitle', 'Multiple farmers and rural producers combine their available quantities to meet larger buyer requirements together.')}
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex items-center gap-2 bg-[#ECF39E] text-[#31572C] font-bold text-sm px-5 py-3 rounded-xl hover:opacity-95 self-start"
          >
            {t('collectiveSelling.joinCta', 'Join as Producer or Buyer')} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[#17251F]">{t('collectiveSelling.openHeading', 'Open Collective Requirements')}</h2>
          {loading ? (
            <div className="h-40 bg-white rounded-2xl border border-gray-100 animate-pulse" />
          ) : requests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-sm text-[#64746B]">
              {t('collectiveSelling.empty', 'No open collective requirements right now. Log in as a Buyer to post one, or as a Producer to contribute!')}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {requests.map((r) => {
                const pct = Math.min(100, Math.round(((r.confirmedQuantity || 0) / (r.requiredQuantity || 1)) * 100));
                return (
                  <div key={r.id} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-full bg-[#ECF39E] text-[#31572C]">
                        {r.status.replace('_', ' ')}
                      </span>
                      <Users className="w-4 h-4 text-[#4F7730]" />
                    </div>
                    <h3 className="font-bold text-[#17251F] text-base">{r.productName}</h3>
                    <div className="text-xs text-[#64746B]">
                      Target: <strong>{r.requiredQuantity} {r.unit}</strong> · Confirmed: <strong>{r.confirmedQuantity} {r.unit}</strong>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-[#4F7730]" style={{ width: `${pct}%` }} />
                    </div>
                    {(r.location?.district || r.location?.village) && (
                      <div className="flex items-center gap-1 text-xs text-[#64746B]">
                        <MapPin className="w-3.5 h-3.5" />
                        {[r.location.village, r.location.district, r.location.state].filter(Boolean).join(', ')}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

