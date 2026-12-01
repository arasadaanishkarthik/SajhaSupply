import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ShieldAlert, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export default function AdminModerationQueue({ mode = 'products' }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'products') {
        const res = await apiRequest('/admin/products');
        setItems(Array.isArray(res) ? res : res?.data || []);
      } else if (mode === 'support') {
        const res = await apiRequest('/admin/support-tickets');
        setItems(Array.isArray(res) ? res : res?.data || []);
      } else if (mode === 'escalations') {
        const res = await apiRequest('/admin/moderation/reports?escalated=true');
        setItems(Array.isArray(res) ? res : res?.data || []);
      } else if (mode === 'reported-users') {
        const res = await apiRequest('/admin/moderation/reports?reportType=user');
        setItems(Array.isArray(res) ? res : res?.data || []);
      } else {
        const res = await apiRequest('/admin/moderation/reports');
        setItems(Array.isArray(res) ? res : res?.data || []);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  const moderateProduct = async (id, moderationStatus) => {
    try {
      await apiRequest(`/admin/products/${id}/moderate`, {
        method: 'PATCH',
        body: { moderationStatus },
      });
      toast.success(`Product marked ${moderationStatus}`);
      load();
    } catch (err) {
      toast.error(err.message || 'Moderation failed');
    }
  };

  const reviewReport = async (id, status) => {
    try {
      await apiRequest(`/admin/moderation/reports/${id}`, {
        method: 'PATCH',
        body: { status },
      });
      toast.success(`Report marked ${status}`);
      load();
    } catch (err) {
      toast.error(err.message || 'Action failed');
    }
  };

  const escalateReport = async (id) => {
    try {
      await apiRequest(`/admin/moderation/reports/${id}/escalate`, {
        method: 'POST',
        body: { escalationReason: 'Escalated by reviewer' },
      });
      toast.success('Escalated to Admin');
      load();
    } catch (err) {
      toast.error(err.message || 'Escalation failed');
    }
  };

  const updateTicket = async (id, status) => {
    try {
      await apiRequest(`/admin/support-tickets/${id}`, {
        method: 'PATCH',
        body: { status },
      });
      toast.success(`Ticket ${status}`);
      load();
    } catch (err) {
      toast.error(err.message || 'Update failed');
    }
  };

  const titles = {
    products: 'Product Moderation',
    reports: 'Reported Listings & Complaints',
    'reported-users': 'Reported Users',
    support: 'Support Tickets',
    escalations: 'Escalated Cases',
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#17251F]">{titles[mode] || 'Moderation'}</h1>
        <p className="text-xs text-[#64746B]">Review, resolve, or escalate moderation items.</p>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-[#64746B]">Loading...</div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-[#91AA56] mx-auto" />
          <div className="text-sm font-bold text-[#17251F]">Queue is clear</div>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm text-[#17251F]">
                  {item.name || item.subject || item.reason || 'Item'}
                </div>
                <div className="text-xs text-[#64746B]">
                  Status: <strong className="uppercase">{item.moderationStatus || item.status}</strong>
                  {item.category ? ` · ${item.category}` : ''}
                  {item.reportType ? ` · ${item.reportType}` : ''}
                  {item.ticketNumber ? ` · ${item.ticketNumber}` : ''}
                </div>
              </div>

              {mode === 'products' ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => moderateProduct(item.id, 'approved')}
                    className="inline-flex items-center gap-1 text-xs font-bold bg-[#31572C] text-white px-3 py-1.5 rounded-xl"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => moderateProduct(item.id, 'changes_requested')}
                    className="text-xs font-bold bg-[#ECF39E] text-[#31572C] px-3 py-1.5 rounded-xl"
                  >
                    Request Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => moderateProduct(item.id, 'rejected')}
                    className="inline-flex items-center gap-1 text-xs font-bold border border-red-200 text-red-700 px-3 py-1.5 rounded-xl"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              ) : mode === 'support' ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateTicket(item.id, 'resolved')}
                    className="text-xs font-bold bg-[#31572C] text-white px-3 py-1.5 rounded-xl"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTicket(item.id, 'closed')}
                    className="text-xs font-bold border border-gray-200 px-3 py-1.5 rounded-xl"
                  >
                    Close
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => reviewReport(item.id, 'resolved')}
                    className="text-xs font-bold bg-[#31572C] text-white px-3 py-1.5 rounded-xl"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => escalateReport(item.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold bg-amber-100 text-amber-900 px-3 py-1.5 rounded-xl"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" /> Escalate
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

