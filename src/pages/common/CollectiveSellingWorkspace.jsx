import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Users, Plus } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export default function CollectiveSellingWorkspace({ mode = 'buyer' }) {
  const isProducer = mode === 'producer';
  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  const [productName, setProductName] = useState('');
  const [requiredQuantity, setRequiredQuantity] = useState('100');
  const [unit, setUnit] = useState('kg');
  const [preferredPrice, setPreferredPrice] = useState('35');

  const [offeredQty, setOfferedQty] = useState('30');
  const [pricePerUnit, setPricePerUnit] = useState('35');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(isProducer ? '/collective-requests' : '/collective-requests?mine=true');
      setRequests(res.data || []);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [isProducer]);

  useEffect(() => {
    load();
  }, [load]);

  const loadDetail = async (id) => {
    try {
      const res = await apiRequest(`/collective-requests/${id}`);
      setSelected(res.data);
    } catch (err) {
      toast.error(err.message || 'Could not load collective request details');
    }
  };

  const createRequest = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/collective-requests', {
        method: 'POST',
        body: JSON.stringify({
          productName,
          requiredQuantity: Number(requiredQuantity),
          unit,
          preferredPrice: Number(preferredPrice),
        }),
      });
      toast.success('Collective requirement created');
      setProductName('');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to create requirement');
    }
  };

  const submitOffer = async (reqId) => {
    try {
      await apiRequest(`/collective-requests/${reqId}/contributions`, {
        method: 'POST',
        body: JSON.stringify({
          offeredQuantity: Number(offeredQty),
          pricePerUnit: Number(pricePerUnit),
        }),
      });
      toast.success('Contribution submitted!');
      loadDetail(reqId);
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to submit contribution');
    }
  };

  const updateContribution = async (contribId, status, reqId) => {
    try {
      await apiRequest(`/collective-requests/contributions/${contribId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast.success(`Contribution ${status}`);
      loadDetail(reqId);
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to update contribution');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#17251F]">
          {isProducer ? 'Collective Selling Opportunities' : 'Collective Requirements'}
        </h1>
        <p className="text-xs text-[#64746B]">
          {isProducer
            ? 'Contribute your available quantity to help fulfil larger buyer requirements.'
            : 'Post bulk requirements so multiple small producers can combine stock to fulfil them.'}
        </p>
      </div>

      {!isProducer && (
        <form onSubmit={createRequest} className="bg-white rounded-2xl border border-gray-200 p-4 grid sm:grid-cols-5 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="text-[11px] font-bold text-[#64746B]">Product Name</label>
            <input
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g. Fresh Tomatoes"
              className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-200 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#64746B]">Required Qty</label>
            <input
              type="number"
              required
              min="1"
              value={requiredQuantity}
              onChange={(e) => setRequiredQuantity(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-200 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#64746B]">Unit & Target ₹</label>
            <div className="flex gap-1.5 mt-1">
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-16 px-2 py-2 rounded-xl border border-gray-200 text-xs"
              />
              <input
                type="number"
                value={preferredPrice}
                onChange={(e) => setPreferredPrice(e.target.value)}
                className="flex-1 px-2 py-2 rounded-xl border border-gray-200 text-xs"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 bg-[#31572C] text-white text-xs font-bold px-4 py-2.5 rounded-xl"
          >
            <Plus className="w-4 h-4" /> Post Requirement
          </button>
        </form>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-[#64746B]">Loading...</div>
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-2">
          <Users className="w-8 h-8 text-[#91AA56] mx-auto" />
          <div className="text-sm font-bold text-[#17251F]">No collective requirements yet</div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {requests.map((r) => {
            const pct = Math.min(100, Math.round(((r.confirmedQuantity || 0) / (r.requiredQuantity || 1)) * 100));
            return (
              <div key={r.id} className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm text-[#17251F]">{r.productName}</div>
                  <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#ECF39E] text-[#31572C]">
                    {r.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs text-[#64746B]">
                  {r.confirmedQuantity} / {r.requiredQuantity} {r.unit} confirmed · Preferred ₹{r.preferredPrice}/{r.unit}
                </div>
                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-[#4F7730]" style={{ width: `${pct}%` }} />
                </div>
                <button
                  type="button"
                  onClick={() => loadDetail(r.id)}
                  className="text-xs font-bold text-[#31572C] hover:underline"
                >
                  View Contributions & Progress →
                </button>
              </div>
            );
          })}
        </div>
      )}

      {selected && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-[#17251F]">
              {selected.productName} ({selected.confirmedQuantity}/{selected.requiredQuantity} {selected.unit})
            </h2>
            <button type="button" onClick={() => setSelected(null)} className="text-xs text-[#64746B]">
              Close
            </button>
          </div>

          {isProducer && ['open', 'partially_committed'].includes(selected.status) && (
            <div className="flex flex-wrap gap-2 items-center bg-[#FAF9F5] p-3 rounded-xl">
              <input
                type="number"
                value={offeredQty}
                onChange={(e) => setOfferedQty(e.target.value)}
                placeholder="Offer Qty"
                className="w-28 px-3 py-1.5 rounded-lg border border-gray-200 text-xs bg-white"
              />
              <input
                type="number"
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
                placeholder="Price/Unit ₹"
                className="w-28 px-3 py-1.5 rounded-lg border border-gray-200 text-xs bg-white"
              />
              <button
                type="button"
                onClick={() => submitOffer(selected.id)}
                className="bg-[#31572C] text-white text-xs font-bold px-4 py-1.5 rounded-lg"
              >
                Contribute Stock
              </button>
            </div>
          )}

          <div className="space-y-2">
            {(selected.contributions || []).length === 0 ? (
              <div className="text-xs text-[#64746B]">No producer contributions submitted yet.</div>
            ) : (
              selected.contributions.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-gray-100">
                  <div className="text-xs">
                    <strong>{c.producerId?.company || c.producerId?.name || 'Producer'}</strong> · {c.offeredQuantity} {c.unit} @ ₹{c.pricePerUnit}/{c.unit}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-gray-100 text-[#17251F]">
                      {c.status}
                    </span>
                    {!isProducer && c.status === 'offered' && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateContribution(c.id, 'confirmed', selected.id)}
                          className="text-xs font-bold bg-[#31572C] text-white px-2.5 py-1 rounded-lg"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => updateContribution(c.id, 'rejected', selected.id)}
                          className="text-xs font-bold border border-red-200 text-red-700 px-2.5 py-1 rounded-lg"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

