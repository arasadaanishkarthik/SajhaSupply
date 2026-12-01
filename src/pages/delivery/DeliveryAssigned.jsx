import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Truck, MapPin, CheckCircle, Navigation, Upload, XCircle } from 'lucide-react';
import { apiRequest, isApiUnavailable, isLocalDemoActive, resolveMediaUrl } from '../../lib/api';
import { loadDemoDeliveries, updateDemoDelivery } from '../../data/deliveries';
import { Badge, Modal } from '../../components/common/UIComponents';
import { toast } from 'sonner';

export default function DeliveryAssigned() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [podModal, setPodModal] = useState(null);
  const [podForm, setPodForm] = useState({ recipientName: '', recipientPhone: '', notes: '' });
  const [uploading, setUploading] = useState(false);

  const loadLocal = useCallback(() => {
    const list = loadDemoDeliveries();
    setItems(list.filter(d => d.status !== 'delivered' && d.status !== 'cancelled'));
  }, []);

  const loadDeliveries = useCallback(async () => {
    setLoading(true);
    if (isLocalDemoActive()) {
      loadLocal();
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/deliveries');
      setItems((Array.isArray(data) ? data : []).filter(d => d.status !== 'delivered' && d.status !== 'cancelled'));
    } catch (err) {
      if (isApiUnavailable(err)) {
        loadLocal();
      } else {
        toast.error(err.message || 'Could not load deliveries');
      }
    } finally {
      setLoading(false);
    }
  }, [loadLocal]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  const applyDemoRespond = (id, action) => {
    updateDemoDelivery(id, { status: action === 'accept' ? 'accepted' : 'cancelled' });
    toast.success(action === 'accept' ? 'Delivery accepted!' : 'Assignment declined');
    loadLocal();
  };

  const respond = async (id, action) => {
    if (isLocalDemoActive()) {
      applyDemoRespond(id, action);
      return;
    }
    try {
      await apiRequest(`/deliveries/${id}/respond`, { method: 'POST', body: { action } });
      toast.success(action === 'accept' ? 'Delivery accepted!' : 'Assignment declined');
      loadDeliveries();
    } catch (err) {
      if (isApiUnavailable(err)) {
        applyDemoRespond(id, action);
      } else {
        toast.error(err.message || 'Could not respond to assignment');
      }
    }
  };

  const applyDemoAdvance = (id, status, extra = {}) => {
    const patch = { status };
    if (status === 'delivered') {
      patch.proofOfDelivery = {
        recipientName: extra.recipientName || 'Hub Coordinator',
        recipientPhone: extra.recipientPhone || '',
        notes: extra.notes || 'Delivered in good condition',
        photoUrl: podModal?.proofOfDelivery?.photoUrl || '',
      };
    }
    updateDemoDelivery(id, patch);
    toast.success(`Delivery updated to ${status.replace('_', ' ')}`);
    setPodModal(null);
    loadLocal();
  };

  const advanceStatus = async (id, status, extra = {}) => {
    if (isLocalDemoActive()) {
      applyDemoAdvance(id, status, extra);
      return;
    }
    try {
      await apiRequest(`/deliveries/${id}/status`, { method: 'PATCH', body: { status, ...extra } });
      toast.success(`Delivery updated to ${status.replace('_', ' ')}`);
      setPodModal(null);
      loadDeliveries();
    } catch (err) {
      if (isApiUnavailable(err)) {
        applyDemoAdvance(id, status, extra);
      } else {
        toast.error(err.message || 'Could not update delivery');
      }
    }
  };

  const handleUploadProof = async (e, del) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isLocalDemoActive()) {
      const localUrl = URL.createObjectURL(file);
      updateDemoDelivery(del.id, { proofOfDelivery: { ...(del.proofOfDelivery || {}), photoUrl: localUrl } });
      setPodModal(prev => prev ? { ...prev, proofOfDelivery: { ...(prev.proofOfDelivery || {}), photoUrl: localUrl } } : prev);
      toast.success('Proof photo attached (demo)');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const res = await apiRequest(`/deliveries/${del.id}/proof`, { method: 'POST', formData: fd });
      toast.success('Proof photo uploaded');
      setPodModal(prev => prev ? { ...prev, proofOfDelivery: { ...(prev.proofOfDelivery || {}), photoUrl: res.url } } : prev);
      loadDeliveries();
    } catch (err) {
      if (isApiUnavailable(err)) {
        const localUrl = URL.createObjectURL(file);
        updateDemoDelivery(del.id, { proofOfDelivery: { ...(del.proofOfDelivery || {}), photoUrl: localUrl } });
        setPodModal(prev => prev ? { ...prev, proofOfDelivery: { ...(prev.proofOfDelivery || {}), photoUrl: localUrl } } : prev);
        toast.success('Proof photo attached (demo)');
      } else {
        toast.error(err.message || 'Proof upload failed');
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{t('delivery.assignedTitle', 'Assigned & Available Deliveries')}</h2>
        <p className="text-sm text-gray-500">{t('delivery.assignedSub', 'Accept tasks, confirm warehouse pickup, and complete deliveries with recipient/photo proof')}</p>
      </div>

      {loading ? (
        <div className="card p-6 text-sm text-gray-500">{t('delivery.loadingAssigned', 'Loading assigned deliveries...')}</div>
      ) : items.length === 0 ? (
        <div className="card p-6 text-sm text-gray-500">{t('delivery.noAssigned', 'No active deliveries assigned right now.')}</div>
      ) : (
        <div className="space-y-4">
          {items.map(del => (
            <div key={del.id} className="card p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base text-gray-900">{del.productSummary}</h3>
                    <Badge status={del.status} label={del.status.replace('_', ' ')} />
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    Task: {del.taskCode} · Mode: {(del.deliveryMode || 'individual').replace('_', ' ')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-gray-900">{del.totalUnits} units</div>
                  <div className="text-xs text-gray-500">{del.vehicle || 'Assigned Vehicle'}</div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 py-3">
                <div className="p-3 bg-page rounded-xl border border-gray-100">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-gray-400" /> Pickup Depot:
                  </div>
                  <div className="text-sm font-medium text-gray-800">{del.pickupLocation}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{del.pickupAddress}</div>
                </div>

                <div className="p-3 bg-forest-50/60 rounded-xl border border-forest-100">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-forest-700 mb-1">
                    <Navigation className="w-3.5 h-3.5 text-forest-600" /> Destination Drop:
                  </div>
                  <div className="text-sm font-bold text-forest-900">{del.dropLocation}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{del.dropAddress}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-gray-100">
                {['pending_assignment', 'assigned'].includes(del.status) && (
                  <>
                    <button onClick={() => respond(del.id, 'accept')} className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> Accept Task
                    </button>
                    {del.status === 'assigned' && (
                      <button onClick={() => respond(del.id, 'decline')} className="btn-secondary text-xs py-1.5 px-3 text-red-600 flex items-center gap-1">
                        <XCircle className="w-3 h-3" /> Decline
                      </button>
                    )}
                  </>
                )}
                {del.status === 'accepted' && (
                  <button onClick={() => advanceStatus(del.id, 'picked_up')} className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1">
                    <Truck className="w-3 h-3" /> Confirm Pickup
                  </button>
                )}
                {del.status === 'picked_up' && (
                  <button onClick={() => advanceStatus(del.id, 'in_transit')} className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1">
                    <Navigation className="w-3 h-3" /> Start Transit
                  </button>
                )}
                {del.status === 'in_transit' && (
                  <button
                    onClick={() => {
                      setPodModal(del);
                      setPodForm({ recipientName: '', recipientPhone: '', notes: '' });
                    }}
                    className="btn-primary text-xs py-1.5 px-3 bg-green-600 hover:bg-green-700 flex items-center gap-1"
                  >
                    <CheckCircle className="w-3 h-3" /> Complete with Proof
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={!!podModal} onClose={() => setPodModal(null)} title={`Proof of Delivery: ${podModal?.taskCode}`}>
        {podModal && (
          <div className="space-y-4">
            <div>
              <label className="label">Recipient Name</label>
              <input
                className="input"
                placeholder="Shopkeeper or Hub Coordinator name"
                value={podForm.recipientName}
                onChange={e => setPodForm(f => ({ ...f, recipientName: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">Recipient Phone (optional)</label>
              <input
                className="input"
                placeholder="+91 ..."
                value={podForm.recipientPhone}
                onChange={e => setPodForm(f => ({ ...f, recipientPhone: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">Delivery Photo Proof (optional if recipient named)</label>
              <div className="flex items-center gap-3">
                <label className="btn-secondary text-xs px-3 py-2 cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> {uploading ? 'Uploading...' : 'Upload Photo'}
                  <input type="file" accept="image/*" className="hidden" onChange={e => handleUploadProof(e, podModal)} />
                </label>
                {podModal.proofOfDelivery?.photoUrl && (
                  <img src={resolveMediaUrl(podModal.proofOfDelivery.photoUrl)} alt="POD" className="h-12 w-12 rounded-lg object-cover border" />
                )}
              </div>
            </div>
            <div>
              <label className="label">Notes</label>
              <textarea
                className="input h-16 resize-none text-xs"
                value={podForm.notes}
                onChange={e => setPodForm(f => ({ ...f, notes: e.target.value }))}
              />
            </div>
            <div className="flex gap-2.5">
              <button type="button" onClick={() => setPodModal(null)} className="btn-secondary flex-1 py-2 text-xs">Cancel</button>
              <button
                type="button"
                onClick={() => advanceStatus(podModal.id, 'delivered', podForm)}
                className="btn-primary flex-1 py-2 text-xs"
              >
                Confirm Delivery
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
