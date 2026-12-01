import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { MessageSquare, Check, X, RefreshCw } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export default function EnquiriesPage({ mode = 'buyer' }) {
  const { t } = useTranslation();
  const isProducer = mode === 'producer';
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviseTarget, setReviseTarget] = useState(null);
  const [revisedPrice, setRevisedPrice] = useState('');
  const [revisedQuantity, setRevisedQuantity] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(isProducer ? '/enquiries/received' : '/enquiries/sent');
      setEnquiries(res.data || []);
    } catch {
      setEnquiries([]);
    } finally {
      setLoading(false);
    }
  }, [isProducer]);

  useEffect(() => {
    load();
  }, [load]);

  const respond = async (id, action, payload = {}) => {
    try {
      await apiRequest(`/enquiries/${id}/respond`, {
        method: 'PATCH',
        body: JSON.stringify({ action, ...payload }),
      });
      toast.success(`Enquiry ${action}ed`);
      setReviseTarget(null);
      load();
    } catch (err) {
      toast.error(err.message || 'Action failed');
    }
  };

  const confirmOrder = async (id) => {
    try {
      await apiRequest(`/enquiries/${id}/confirm`, { method: 'POST', body: JSON.stringify({}) });
      toast.success('Enquiry confirmed and order created!');
      load();
    } catch (err) {
      toast.error(err.message || 'Could not confirm order');
    }
  };

  const cancelEnquiry = async (id) => {
    try {
      await apiRequest(`/enquiries/${id}/cancel`, { method: 'PATCH' });
      toast.success('Enquiry cancelled');
      load();
    } catch (err) {
      toast.error(err.message || 'Could not cancel enquiry');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#17251F]">
            {isProducer ? 'Buyer Enquiries' : 'My Enquiries'}
          </h1>
          <p className="text-xs text-[#64746B]">
            {isProducer
              ? 'Review incoming buyer requests, accept, reject, or propose revised terms.'
              : 'Track your product enquiries and confirm agreed terms into orders.'}
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-50"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-[#64746B]">
          Loading enquiries...
        </div>
      ) : enquiries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-2">
          <MessageSquare className="w-8 h-8 text-[#91AA56] mx-auto" />
          <div className="text-sm font-bold text-[#17251F]">No enquiries yet</div>
          <div className="text-xs text-[#64746B]">
            {isProducer ? 'Incoming buyer enquiries will appear here.' : 'Send an enquiry from any product listing.'}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {enquiries.map((e) => (
            <div key={e.id} className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-sm text-[#17251F]">{e.productName}</div>
                  <div className="text-xs text-[#64746B]">
                    Requested: <strong>{e.requestedQuantity} {e.unit}</strong>
                    {e.proposedPrice != null && <> · Proposed: <strong>₹{e.proposedPrice}</strong></>}
                  </div>
                </div>
                <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-full bg-[#ECF39E] text-[#31572C]">
                  {e.status}
                </span>
              </div>

              {e.message && <div className="text-xs text-[#17251F] bg-[#FAF9F5] p-2.5 rounded-xl">{e.message}</div>}

              {e.producerResponse?.note && (
                <div className="text-xs text-[#31572C] bg-[#ECF39E]/40 p-2.5 rounded-xl">
                  <strong>Producer response:</strong> {e.producerResponse.note}
                  {e.producerResponse.revisedPrice != null && ` · Revised Price: ₹${e.producerResponse.revisedPrice}`}
                  {e.producerResponse.revisedQuantity != null && ` · Revised Qty: ${e.producerResponse.revisedQuantity}`}
                </div>
              )}

              {isProducer && ['pending', 'revised'].includes(e.status) && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => respond(e.id, 'accept')}
                    className="inline-flex items-center gap-1 text-xs font-bold bg-[#31572C] text-white px-3 py-1.5 rounded-xl"
                  >
                    <Check className="w-3.5 h-3.5" /> Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReviseTarget(e.id);
                      setRevisedPrice(String(e.proposedPrice ?? ''));
                      setRevisedQuantity(String(e.requestedQuantity ?? ''));
                      setNote('');
                    }}
                    className="text-xs font-bold bg-[#ECF39E] text-[#31572C] px-3 py-1.5 rounded-xl"
                  >
                    Propose Terms
                  </button>
                  <button
                    type="button"
                    onClick={() => respond(e.id, 'reject', { note: 'Unavailable at requested terms' })}
                    className="inline-flex items-center gap-1 text-xs font-bold border border-red-200 text-red-700 px-3 py-1.5 rounded-xl"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              )}

              {isProducer && reviseTarget === e.id && (
                <div className="grid sm:grid-cols-3 gap-2 pt-2 border-t border-gray-100">
                  <input
                    type="number"
                    placeholder="Revised Price ₹"
                    value={revisedPrice}
                    onChange={(ev) => setRevisedPrice(ev.target.value)}
                    className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Revised Qty"
                    value={revisedQuantity}
                    onChange={(ev) => setRevisedQuantity(ev.target.value)}
                    className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Note"
                      value={note}
                      onChange={(ev) => setNote(ev.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        respond(e.id, 'revise', {
                          ...(revisedPrice ? { revisedPrice: Number(revisedPrice) } : {}),
                          ...(revisedQuantity ? { revisedQuantity: Number(revisedQuantity) } : {}),
                          note,
                        })
                      }
                      className="text-xs font-bold bg-[#4F7730] text-white px-3 py-2 rounded-xl"
                    >
                      Send
                    </button>
                  </div>
                </div>
              )}

              {!isProducer && ['accepted', 'revised'].includes(e.status) && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => confirmOrder(e.id)}
                    className="text-xs font-bold bg-[#31572C] text-white px-4 py-2 rounded-xl"
                  >
                    Confirm & Create Order
                  </button>
                  {e.status === 'revised' && (
                    <button
                      type="button"
                      onClick={() => cancelEnquiry(e.id)}
                      className="text-xs font-bold border border-gray-200 text-[#64746B] px-3 py-2 rounded-xl"
                    >
                      Decline
                    </button>
                  )}
                </div>
              )}

              {!isProducer && e.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => cancelEnquiry(e.id)}
                  className="text-xs font-semibold text-red-600 hover:underline"
                >
                  Cancel Enquiry
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

