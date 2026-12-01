import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Package, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../lib/api';

export default function ProducerDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest(`/products/suppliers/${id}`)
      .then((res) => setData(res?.producer ? res : res?.data || null))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="min-h-screen bg-[#FAF9F5] pt-24 pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <Link to="/producers" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#31572C]">
          <ArrowLeft className="w-4 h-4" /> {t('producers.backToProducers', 'Back to Producers')}
        </Link>

        {loading ? (
          <div className="h-48 bg-white rounded-2xl border border-gray-100 animate-pulse" />
        ) : !data ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-sm text-[#64746B]">
            {t('producers.notFound', 'Producer not found.')}
          </div>
        ) : (
          <>
            <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-2xl font-bold text-[#17251F]">{data.producer.name}</h1>
                <span className="inline-flex items-center gap-1 text-xs font-bold bg-[#ECF39E] text-[#31572C] px-3 py-1 rounded-full">
                  <Star className="w-3.5 h-3.5" /> {(data.producer.rating ?? 4.5).toFixed(1)}
                </span>
              </div>
              <div className="text-xs font-semibold text-[#4F7730]">{data.producer.businessType}</div>
              {data.producer.location && (
                <div className="flex items-center gap-1.5 text-xs text-[#64746B]">
                  <MapPin className="w-3.5 h-3.5" /> {data.producer.location}
                </div>
              )}
              {data.producer.description && (
                <p className="text-sm text-[#64746B] pt-2">{data.producer.description}</p>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#17251F]">{t('producers.availableProducts', 'Available Products')} ({data.products.length})</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.products.map((prod) => (
                  <Link
                    key={prod.id}
                    to={`/products/${prod.id}`}
                    className="bg-white rounded-2xl border border-gray-200 p-4 hover:shadow-md transition-shadow space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#4F7730]">{prod.category}</span>
                      <Package className="w-4 h-4 text-[#91AA56]" />
                    </div>
                    <div className="font-bold text-[#17251F]">{prod.name}</div>
                    <div className="text-sm font-bold text-[#31572C]">
                      ₹{prod.wholesalePrice || prod.price} / {prod.unit}
                    </div>
                    <div className="text-xs text-[#64746B]">
                      Stock: {prod.availableStock} {prod.unit} · MOQ: {prod.minimumOrderQuantity}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

