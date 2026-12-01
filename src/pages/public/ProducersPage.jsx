import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Star, Store, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../lib/api';

export default function ProducersPage() {
  const { t } = useTranslation();
  const [producers, setProducers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    apiRequest('/products/suppliers')
      .then((res) => setProducers(Array.isArray(res) ? res : res?.data || []))
      .catch(() => setProducers([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = producers.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.name || '').toLowerCase().includes(q) ||
      (p.location || '').toLowerCase().includes(q) ||
      (p.businessType || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#FAF9F5] pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-[#17251F]">{t('producers.title', 'Explore Rural Producers')}</h1>
            <p className="text-sm text-[#64746B] mt-1">
              {t('producers.subtitle', 'Connect directly with verified farmers, artisans, and rural suppliers.')}
            </p>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('producers.searchPlaceholder', 'Search by producer or village...')}
            className="w-full sm:w-72 px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
          />
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-44 rounded-2xl bg-white border border-gray-100 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-sm text-[#64746B]">
            {t('producers.empty', 'No verified producers match your search yet.')}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((p) => (
              <Link
                key={p.id}
                to={`/producers/${p.id}`}
                className="bg-white rounded-2xl border border-gray-200/80 p-5 hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-[#ECF39E]/70 text-[#31572C] flex items-center justify-center">
                      <Store className="w-5 h-5" />
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {(p.rating ?? 4.5).toFixed(1)}
                    </span>
                  </div>
                  <h2 className="font-bold text-[#17251F] text-base">{p.name}</h2>
                  <div className="text-xs text-[#4F7730] font-semibold">{p.businessType || 'Producer'}</div>
                  {p.location && (
                    <div className="flex items-center gap-1.5 text-xs text-[#64746B]">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{p.location}</span>
                    </div>
                  )}
                  {p.description && (
                    <p className="text-xs text-[#64746B] line-clamp-2">{p.description}</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs font-semibold text-[#31572C]">
                  <span>{p.productCount ?? 0} active listings</span>
                  <span className="inline-flex items-center gap-1">
                    View Profile <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

