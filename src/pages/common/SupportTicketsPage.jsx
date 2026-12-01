import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { LifeBuoy, Send } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export default function SupportTicketsPage() {
  const { t } = useTranslation();
  const [tickets, setTickets] = useState([]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('other');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/support-tickets/mine');
      setTickets(Array.isArray(res) ? res : res?.data || []);
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/support-tickets', {
        method: 'POST',
        body: { subject, category, description },
      });
      toast.success('Support ticket submitted');
      setSubject('');
      setDescription('');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to submit ticket');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#17251F]">{t('support.title', 'Support & Helpdesk')}</h1>
        <p className="text-xs text-[#64746B]">{t('support.subtitle', 'Submit a support ticket to our moderation & support team.')}</p>
      </div>

      <form onSubmit={submit} className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t('support.subjectPlaceholder', 'Ticket Subject')}
            className="sm:col-span-2 px-3 py-2 rounded-xl border border-gray-200 text-xs"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
          >
            <option value="order">Order Issue</option>
            <option value="listing">Listing Issue</option>
            <option value="payment">Payment</option>
            <option value="delivery">Delivery</option>
            <option value="account">Account</option>
            <option value="other">Other</option>
          </select>
        </div>
        <textarea
          required
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe your issue..."
          className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 bg-[#31572C] text-white text-xs font-bold px-4 py-2 rounded-xl"
        >
          <Send className="w-3.5 h-3.5" /> Submit Ticket
        </button>
      </form>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-[#64746B]">Loading...</div>
      ) : tickets.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-2">
          <LifeBuoy className="w-8 h-8 text-[#91AA56] mx-auto" />
          <div className="text-sm font-bold text-[#17251F]">No support tickets yet</div>
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="bg-white rounded-2xl border border-gray-200 p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-[#17251F]">
                  {t.ticketNumber} · {t.subject}
                </div>
                <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#ECF39E] text-[#31572C]">
                  {t.status}
                </span>
              </div>
              <div className="text-xs text-[#64746B]">{t.description}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

