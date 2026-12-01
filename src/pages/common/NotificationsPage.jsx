import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export default function NotificationsPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/notifications');
      setItems(res?.items || (Array.isArray(res) ? res : res?.data || []));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      load();
    } catch {}
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#17251F]">{t('nav.notifications')}</h1>
          <p className="text-xs text-[#64746B]">{t('notifications.subtitle', 'Updates on enquiries, orders, deliveries, and moderation.')}</p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 text-xs font-bold bg-white border border-gray-200 px-3 py-2 rounded-xl"
        >
          <CheckCheck className="w-4 h-4 text-[#31572C]" /> {t('nav.markAllRead')}
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-[#64746B]">{t('common.loading')}</div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-2">
          <Bell className="w-8 h-8 text-[#91AA56] mx-auto" />
          <div className="text-sm font-bold text-[#17251F]">{t('notifications.allCaughtUp', 'All caught up')}</div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <div
              key={n.id || n._id}
              className={`rounded-2xl border p-4 ${n.isRead ? 'bg-white border-gray-200' : 'bg-[#ECF39E]/30 border-[#91AA56]'}`}
            >
              <div className="font-bold text-sm text-[#17251F]">{n.title}</div>
              <div className="text-xs text-[#64746B] mt-0.5">{n.message}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

