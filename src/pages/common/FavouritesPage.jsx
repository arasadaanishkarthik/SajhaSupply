import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Heart, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export default function FavouritesPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/favourites');
      setItems(Array.isArray(res) ? res : res?.data || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (targetType, targetId) => {
    try {
      await apiRequest(`/favourites/${targetType}/${targetId}`, { method: 'DELETE' });
      toast.success('Removed from favourites');
      load();
    } catch (err) {
      toast.error(err.message || 'Could not remove favourite');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#17251F]">{t('favourites.title', 'Saved Favourites')}</h1>
        <p className="text-xs text-[#64746B]">{t('favourites.subtitle', 'Your favourite products and rural producers.')}</p>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-[#64746B]">{t('common.loading')}</div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-2">
          <Heart className="w-8 h-8 text-[#91AA56] mx-auto" />
          <div className="text-sm font-bold text-[#17251F]">{t('favourites.empty', 'No favourites saved yet')}</div>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((f) => (
            <div key={f.id} className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#ECF39E] text-[#31572C]">
                  {f.targetType}
                </span>
                <div className="font-bold text-sm text-[#17251F] mt-2">
                  {f.item?.name || 'Saved Item'}
                </div>
                {f.item?.location && <div className="text-xs text-[#64746B] mt-0.5">{f.item.location}</div>}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <Link
                  to={f.targetType === 'product' ? `/products/${f.targetId}` : `/producers/${f.targetId}`}
                  className="text-xs font-bold text-[#31572C] hover:underline"
                >
                  View Details
                </Link>
                <button
                  type="button"
                  onClick={() => remove(f.targetType, f.targetId)}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                  title="Remove"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

