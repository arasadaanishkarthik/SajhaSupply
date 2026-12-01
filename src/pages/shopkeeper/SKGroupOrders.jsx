import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Users, Calendar, CheckCircle2, MapPin, XCircle, RotateCcw } from 'lucide-react';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { groupOrders as seedGroupOrders } from '../../data/groupOrders';
import { useProducts } from '../../hooks/useProducts';
import { useAuth } from '../../context/AuthContext';
import { Badge, ProgressBar, Modal } from '../../components/common/UIComponents';
import { toast } from 'sonner';

const DEMO_GROUPS_KEY = 'sajha_demo_group_orders_v1';

function normalizeDemoGroup(go) {
  const unit = go.unit || 'units';
  const remainingQty = Math.max(0, (go.targetQty || 0) - (go.currentQty || 0));
  const village = go.village || go.villages?.[0]?.villageName || 'Rampur';
  return {
    ...go,
    unit,
    village,
    remainingQty,
    effectiveBulkPrice: go.effectiveBulkPrice ?? go.bulkPrice,
    myContribution: go.myContribution || 0,
    personalSavings: go.personalSavings || 0,
  };
}

function loadDemoGroups() {
  try {
    const raw = localStorage.getItem(DEMO_GROUPS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.map(normalizeDemoGroup);
    }
  } catch {
    // ignore storage parse error
  }
  const seeded = seedGroupOrders.map(normalizeDemoGroup);
  localStorage.setItem(DEMO_GROUPS_KEY, JSON.stringify(seeded));
  return seeded;
}

function saveDemoGroups(list) {
  localStorage.setItem(DEMO_GROUPS_KEY, JSON.stringify(list));
}

export default function SKGroupOrders() {
  const { currentUser } = useAuth();
  const { products } = useProducts();
  const location = useLocation();
  const [filter, setFilter] = useState('all');
  const [villageFilter, setVillageFilter] = useState('');
  const [joinModal, setJoinModal] = useState(null);
  const [createModal, setCreateModal] = useState(false);
  const [qty, setQty] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ordersList, setOrdersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newOrder, setNewOrder] = useState({
    productId: '',
    title: '',
    targetQty: 200,
    initialQty: 25,
    deadline: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    deliveryMode: 'collection_point',
    description: '',
  });

  const filterDemoList = useCallback(
    (list) =>
      list
        .filter((g) => filter === 'all' || g.status === filter)
        .filter((g) => {
          if (!villageFilter.trim()) return true;
          const q = villageFilter.trim().toLowerCase();
          return (
            (g.village || '').toLowerCase().includes(q) ||
            (g.villages || []).some((v) => (v.villageName || '').toLowerCase().includes(q))
          );
        }),
    [filter, villageFilter]
  );

  const loadGroups = useCallback(async () => {
    setLoading(true);
    if (isLocalDemoActive()) {
      setOrdersList(filterDemoList(loadDemoGroups()));
      setLoading(false);
      return;
    }
    try {
      const qs = new URLSearchParams();
      if (filter !== 'all') qs.set('status', filter);
      if (villageFilter.trim()) qs.set('village', villageFilter.trim());
      const query = qs.toString() ? `?${qs.toString()}` : '';
      const data = await apiRequest(`/group-orders${query}`);
      setOrdersList(Array.isArray(data) ? data : []);
    } catch (err) {
      if (isApiUnavailable(err)) {
        setOrdersList(filterDemoList(loadDemoGroups()));
      } else {
        toast.error(err.message || 'Could not load collective orders');
      }
    } finally {
      setLoading(false);
    }
  }, [filter, villageFilter, filterDemoList]);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    const pre = location.state?.preselectProductId;
    if (pre) {
      setNewOrder((prev) => ({
        ...prev,
        productId: pre,
        initialQty: Number(location.state?.prefillQty) || prev.initialQty,
      }));
      setCreateModal(true);
    }
  }, [location.state]);

  const handleRespondQuote = async (groupId, decision) => {
    const applyDemo = () => {
      const next = loadDemoGroups().map((g) => {
        if (g.id !== groupId) return g;
        return normalizeDemoGroup({
          ...g,
          myApprovalStatus: decision === 'approve' ? 'approved' : 'rejected',
          status: decision === 'approve' ? 'confirmed' : g.status,
        });
      });
      saveDemoGroups(next);
      setOrdersList(filterDemoList(next));
      toast.success(decision === 'approve' ? 'Quotation approved! Your individual order is confirmed.' : 'Quotation declined');
    };
    if (isLocalDemoActive()) {
      applyDemo();
      return;
    }
    try {
      await apiRequest(`/group-orders/${groupId}/respond-quote`, {
        method: 'POST',
        body: { decision },
      });
      toast.success(decision === 'approve' ? 'Quotation approved! Your individual order is confirmed.' : 'Quotation declined');
      loadGroups();
    } catch (err) {
      if (isApiUnavailable(err)) {
        applyDemo();
      } else {
        toast.error(err.message || 'Could not submit quotation decision');
      }
    }
  };

  const demoJoin = (parsedQty) => {
    const myVillage = currentUser?.village || 'Rampur';
    const next = loadDemoGroups().map((g) => {
      if (g.id !== joinModal.id) return g;
      const newQty = g.currentQty + parsedQty;
      const newContribution = (g.myContribution || 0) + parsedQty;
      const existingVillage = (g.villages || []).find(
        (v) => v.villageName?.toLowerCase() === myVillage.toLowerCase()
      );
      const nextVillages = existingVillage
        ? g.villages.map((v) =>
            v.villageName?.toLowerCase() === myVillage.toLowerCase()
              ? { ...v, qty: v.qty + parsedQty, shopkeepers: v.shopkeepers + (g.myContribution ? 0 : 1) }
              : v
          )
        : [...(g.villages || []), { villageId: `v-${Date.now()}`, villageName: myVillage, qty: parsedQty, shopkeepers: 1 }];
      return normalizeDemoGroup({
        ...g,
        currentQty: newQty,
        status: newQty >= g.targetQty ? 'target_achieved' : g.status,
        myContribution: newContribution,
        personalSavings: newContribution * (g.savingsPerUnit || 0),
        villages: nextVillages,
      });
    });
    saveDemoGroups(next);
    setOrdersList(filterDemoList(next));
    toast.success(`Joined! Added ${parsedQty} units to ${joinModal.productName}`);
    setJoinModal(null);
    setQty('');
  };

  const handleJoin = async () => {
    const parsedQty = Number(qty);
    if (!parsedQty || parsedQty < 1) {
      toast.error('Please enter a valid quantity');
      return;
    }
    setSubmitting(true);
    if (isLocalDemoActive()) {
      demoJoin(parsedQty);
      setSubmitting(false);
      return;
    }
    try {
      await apiRequest(`/group-orders/${joinModal.id}/join`, {
        method: 'POST',
        body: { quantity: parsedQty },
      });
      toast.success(`Joined! Added ${parsedQty} units to ${joinModal.productName}`);
      setJoinModal(null);
      setQty('');
      loadGroups();
    } catch (err) {
      if (isApiUnavailable(err)) {
        demoJoin(parsedQty);
      } else {
        toast.error(err.message || 'Failed to join collective order');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const demoWithdraw = (id) => {
    const next = loadDemoGroups().map((g) => {
      if (g.id !== id) return g;
      const removeQty = g.myContribution || 0;
      return normalizeDemoGroup({
        ...g,
        currentQty: Math.max(0, g.currentQty - removeQty),
        myContribution: 0,
        personalSavings: 0,
      });
    });
    saveDemoGroups(next);
    setOrdersList(filterDemoList(next));
    toast.success('Withdrawn from collective order');
  };

  const handleWithdraw = async (id) => {
    if (isLocalDemoActive()) {
      demoWithdraw(id);
      return;
    }
    try {
      await apiRequest(`/group-orders/${id}/withdraw`, { method: 'POST' });
      toast.success('Withdrawn from collective order');
      loadGroups();
    } catch (err) {
      if (isApiUnavailable(err)) {
        demoWithdraw(id);
      } else {
        toast.error(err.message || 'Could not withdraw');
      }
    }
  };

  const demoCancel = (id) => {
    const next = loadDemoGroups().map((g) =>
      g.id === id ? normalizeDemoGroup({ ...g, status: 'cancelled' }) : g
    );
    saveDemoGroups(next);
    setOrdersList(filterDemoList(next));
    toast.success('Collective order cancelled');
  };

  const handleCancel = async (id) => {
    if (isLocalDemoActive()) {
      demoCancel(id);
      return;
    }
    try {
      await apiRequest(`/group-orders/${id}/cancel`, { method: 'POST', body: { reason: 'Cancelled by organizer' } });
      toast.success('Collective order cancelled');
      loadGroups();
    } catch (err) {
      if (isApiUnavailable(err)) {
        demoCancel(id);
      } else {
        toast.error(err.message || 'Could not cancel group order');
      }
    }
  };

  const demoCreate = (productId) => {
    const prod = products.find((p) => p.id === productId) || products[0];
    const target = Number(newOrder.targetQty) || 200;
    const initial = Number(newOrder.initialQty) || 25;
    const myVillage = currentUser?.village || 'Rampur';
    const savingsPerUnit = Math.max(0, (prod?.unitPrice || 100) - (prod?.bulkPrice || 85));
    const created = normalizeDemoGroup({
      id: `go-${Date.now()}`,
      title: newOrder.title?.trim() || `${prod?.name || 'Collective'} Pool`,
      productId: prod?.id || productId,
      productName: prod?.name || 'Collective Product',
      productVariant: prod?.variant || '1 Unit',
      unit: prod?.unit || 'units',
      supplierId: prod?.supplierId || 's1',
      supplierName: prod?.supplier || 'Verified Supplier',
      status: initial >= target ? 'target_achieved' : 'active',
      targetQty: target,
      currentQty: initial,
      unitPrice: prod?.unitPrice || 100,
      bulkPrice: prod?.bulkPrice || 85,
      savingsPerUnit,
      deadline: newOrder.deadline,
      deliveryMode: newOrder.deliveryMode,
      createdBy: currentUser?.id || 'u1',
      createdAt: new Date().toISOString().slice(0, 10),
      village: myVillage,
      myContribution: initial,
      personalSavings: initial * savingsPerUnit,
      villages: [{ villageId: 'v-demo', villageName: myVillage, qty: initial, shopkeepers: 1 }],
      description: newOrder.description?.trim() || 'Collective village procurement pool.',
    });
    const next = [created, ...loadDemoGroups()];
    saveDemoGroups(next);
    setOrdersList(filterDemoList(next));
    toast.success('Collective group order published!');
    setCreateModal(false);
    setNewOrder({
      productId: '',
      title: '',
      targetQty: 200,
      initialQty: 25,
      deadline: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      deliveryMode: 'collection_point',
      description: '',
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const productId = newOrder.productId || products[0]?.id;
    if (!productId) {
      toast.error('Please select a catalog product');
      return;
    }
    setSubmitting(true);
    if (isLocalDemoActive()) {
      demoCreate(productId);
      setSubmitting(false);
      return;
    }
    try {
      await apiRequest('/group-orders', {
        method: 'POST',
        body: {
          productId,
          title: newOrder.title,
          targetQty: Number(newOrder.targetQty),
          initialQty: Number(newOrder.initialQty),
          deadline: new Date(`${newOrder.deadline}T23:59:59`).toISOString(),
          deliveryMode: newOrder.deliveryMode,
          description: newOrder.description,
        },
      });
      toast.success('Collective group order created!');
      setCreateModal(false);
      loadGroups();
    } catch (err) {
      if (isApiUnavailable(err)) {
        demoCreate(productId);
      } else {
        toast.error(err.message || 'Could not create collective order');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/80">
        <div>
          <span className="badge bg-forest-100/80 text-forest-800 border border-forest-200 mb-1.5">
            Core Procurement Engine
          </span>
          <h2 className="text-2xl font-extrabold text-[#17251F] tracking-tight">Village Collective Orders</h2>
          <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
            Join ongoing bulk orders or initiate a new procurement pool for your village cluster
          </p>
        </div>
        <button onClick={() => setCreateModal(true)} className="btn-primary flex items-center gap-2 self-start sm:self-auto text-xs py-2.5 px-4 shadow-md">
          <Plus className="w-4 h-4" /> Create Collective Order
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide py-1">
          {['all', 'active', 'target_achieved', 'quoted', 'confirmed', 'processing', 'dispatched', 'delivered'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all capitalize whitespace-nowrap ${
                filter === f
                  ? 'bg-forest-600 text-white border-forest-600 shadow-xs'
                  : 'bg-white/60 text-[#64746B] border-white/80 hover:bg-white/90'
              }`}
            >
              {f === 'all' ? 'All Orders' : f.replace('_', ' ')}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={villageFilter}
          onChange={e => setVillageFilter(e.target.value)}
          placeholder="Filter nearby village..."
          className="input sm:w-52 text-xs"
        />
      </div>

      {loading ? (
        <div className="glass-card p-8 text-center text-sm text-[#64746B]">Loading collective orders...</div>
      ) : ordersList.length === 0 ? (
        <div className="glass-card p-8 text-center text-sm text-[#64746B]">
          No collective orders match this filter yet. Create one to start pooling demand!
        </div>
      ) : (
        <div className="space-y-4">
          {ordersList.map((go, i) => {
            const pct = Math.min(100, Math.round((go.currentQty / go.targetQty) * 100));
            const totalSaving = (go.savingsPerUnit || 0) * go.currentQty;
            const isOpen = ['active', 'target_achieved'].includes(go.status);
            const isCreator = currentUser && go.createdBy?.toString() === currentUser.id?.toString();

            return (
              <motion.div
                key={go.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className="glass-card p-5 sm:p-6 border border-white/80 hover:shadow-card-hover transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="font-extrabold text-base text-[#17251F]">{go.productName}</h3>
                      <Badge status={go.status} label={go.status.replace('_', ' ')} />
                      {go.myContribution > 0 && (
                        <span className="badge bg-forest-100/90 text-forest-800 border border-forest-200 font-bold">
                          ✓ Joined ({go.myContribution} {go.unit})
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#64746B]">
                      {go.productVariant} · Supplier: <strong className="text-[#17251F]">{go.supplierName}</strong> · Hub: <strong>{go.village}</strong>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-[#64746B]">
                      <span className="flex items-center gap-1 font-medium"><Users className="w-3.5 h-3.5 text-forest-600" /> {(go.villages || []).length} participating villages</span>
                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-gray-400" /> Closes: {new Date(go.deadline).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col sm:items-end justify-between sm:justify-start gap-1 p-3 sm:p-0 bg-white/50 sm:bg-transparent rounded-xl border sm:border-0 border-white/80">
                    <div className="text-[11px] text-[#64746B]">Retail: <s className="text-gray-400">₹{go.unitPrice}</s></div>
                    <div className="text-xl font-extrabold text-forest-700">₹{go.effectiveBulkPrice ?? go.bulkPrice} <span className="text-xs font-normal">/ {go.unit}</span></div>
                    <div className="text-xs font-bold text-amber-600">Save ₹{go.savingsPerUnit} per {go.unit}</div>
                  </div>
                </div>

                <div className="mb-4">
                  <div className="flex justify-between text-xs text-[#64746B] mb-1.5 font-medium">
                    <span className="text-[#17251F] font-bold">{go.currentQty.toLocaleString()} {go.unit} gathered ({go.remainingQty} remaining)</span>
                    <span>Target: {go.targetQty.toLocaleString()} {go.unit} ({pct}%)</span>
                  </div>
                  <ProgressBar value={go.currentQty} max={go.targetQty} color={pct >= 100 ? 'forest' : 'amber'} />
                </div>

                {go.minThresholds?.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-4">
                    {go.minThresholds.map((t, ti) => (
                      <span
                        key={ti}
                        className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium ${
                          go.currentQty >= t.qty ? 'bg-forest-50 border-forest-300 text-forest-800 font-bold' : 'bg-white/50 border-gray-200 text-[#64746B]'
                        }`}
                      >
                        {t.label}: {t.qty}+ units → ₹{t.price}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mb-4">
                  <div className="text-[11px] font-bold text-[#64746B] uppercase tracking-wider mb-2">
                    Participating Village Hubs
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(go.villages || []).map((v, vi) => (
                      <div key={vi} className="bg-white/60 p-2.5 rounded-xl border border-white/80 text-xs">
                        <div className="font-bold text-[#17251F] flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-forest-600" /> {v.villageName}
                        </div>
                        <div className="text-[11px] text-[#64746B] mt-0.5">{v.qty} units ({v.shopkeepers} shops)</div>
                      </div>
                    ))}
                  </div>
                </div>

                {go.status === 'quoted' && go.myContribution > 0 && go.myApprovalStatus !== 'approved' && (
                  <div className="mb-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-amber-950">
                      <div className="font-bold text-sm text-amber-900">
                        Producer Quotation Ready: ₹{go.quotation?.unitPrice ?? go.effectiveBulkPrice ?? go.bulkPrice} / {go.unit}
                      </div>
                      <div className="mt-0.5">
                        Your share: <strong>{go.myContribution} {go.unit}</strong> · Total: <strong>₹{((go.quotation?.unitPrice ?? go.effectiveBulkPrice ?? go.bulkPrice) * go.myContribution).toLocaleString('en-IN')}</strong>
                        {go.quotation?.note ? ` · "${go.quotation.note}"` : ''}
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRespondQuote(go.id, 'approve')}
                        className="btn-primary text-xs px-3.5 py-2"
                      >
                        Approve & Confirm Order
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondQuote(go.id, 'reject')}
                        className="btn-secondary text-xs px-3 py-2 text-red-600 border-red-200"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-gray-100/70">
                  <div className="text-xs text-[#64746B]">
                    Community Savings: <strong className="text-forest-700 font-extrabold">₹{totalSaving.toLocaleString()}</strong>
                    {go.myContribution > 0 && (
                      <span className="ml-2 text-amber-700 font-bold">· Your Savings: ₹{(go.personalSavings || 0).toLocaleString()}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {isOpen && (
                      <button
                        onClick={() => { setJoinModal(go); setQty(''); }}
                        className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shadow-sm"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> {go.myContribution > 0 ? 'Add More Units' : 'Join Collective Order'}
                      </button>
                    )}
                    {go.status === 'active' && go.myContribution > 0 && (
                      <button
                        onClick={() => handleWithdraw(go.id)}
                        className="btn-secondary text-xs py-2 px-3 flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Withdraw
                      </button>
                    )}
                    {isOpen && isCreator && (
                      <button
                        onClick={() => handleCancel(go.id)}
                        className="btn-secondary text-xs py-2 px-3 text-red-600 border-red-200 hover:bg-red-50 flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel Pool
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <Modal isOpen={!!joinModal} onClose={() => setJoinModal(null)} title={`Join Order: ${joinModal?.productName}`}>
        {joinModal && (
          <div className="space-y-4">
            <div className="p-4 bg-forest-50/80 rounded-xl border border-forest-100 text-xs text-[#17251F] space-y-1.5">
              <div className="flex justify-between">
                <span>Wholesale Collective Rate:</span>
                <strong className="text-forest-700 text-sm">₹{joinModal.effectiveBulkPrice ?? joinModal.bulkPrice} / {joinModal.unit}</strong>
              </div>
              <div className="flex justify-between">
                <span>Standard Retail:</span>
                <span className="text-gray-400 line-through">₹{joinModal.unitPrice}</span>
              </div>
              <div className="flex justify-between text-forest-700 font-bold pt-1 border-t border-forest-200">
                <span>Direct Savings:</span>
                <span>₹{joinModal.savingsPerUnit} per {joinModal.unit}</span>
              </div>
            </div>

            <div>
              <label className="label">Your Contribution Quantity ({joinModal.unit})</label>
              <input
                type="number"
                min="1"
                className="input"
                placeholder="e.g. 50"
                value={qty}
                onChange={e => setQty(e.target.value)}
                autoFocus
              />
              <p className="text-[11px] text-[#64746B] mt-1">Delivered to {currentUser?.village || joinModal.village} hub.</p>
            </div>

            {Number(qty) > 0 && (
              <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl flex justify-between text-xs">
                <span className="text-amber-800 font-semibold">Estimated Personal Savings:</span>
                <span className="font-extrabold text-amber-900">₹{(joinModal.savingsPerUnit * Number(qty)).toLocaleString()}</span>
              </div>
            )}

            <div className="flex gap-2.5 pt-2">
              <button type="button" onClick={() => setJoinModal(null)} className="btn-secondary flex-1 py-2.5 text-xs">Cancel</button>
              <button type="button" disabled={submitting} onClick={handleJoin} className="btn-primary flex-1 py-2.5 text-xs">
                {submitting ? 'Pooling...' : 'Confirm & Pool Order'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={createModal} onClose={() => setCreateModal(false)} title="Initiate Village Collective Order">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label">Catalog Product</label>
            <select
              className="input text-xs"
              value={newOrder.productId || products[0]?.id || ''}
              onChange={e => setNewOrder({ ...newOrder, productId: e.target.value })}
              required
            >
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.variant}) — Bulk ₹{p.bulkPrice} vs Retail ₹{p.unitPrice}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Group Pool Title</label>
            <input
              className="input"
              placeholder="e.g. Rampur Cooking Oil Monthly Pool"
              value={newOrder.title}
              onChange={e => setNewOrder({ ...newOrder, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Target Threshold (Units)</label>
              <input
                type="number"
                min="1"
                className="input"
                required
                value={newOrder.targetQty}
                onChange={e => setNewOrder({ ...newOrder, targetQty: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Your Initial Qty</label>
              <input
                type="number"
                min="1"
                className="input"
                required
                value={newOrder.initialQty}
                onChange={e => setNewOrder({ ...newOrder, initialQty: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Closing Date</label>
              <input
                type="date"
                className="input"
                required
                value={newOrder.deadline}
                onChange={e => setNewOrder({ ...newOrder, deadline: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Delivery Mode</label>
              <select
                className="input text-xs"
                value={newOrder.deliveryMode}
                onChange={e => setNewOrder({ ...newOrder, deliveryMode: e.target.value })}
              >
                <option value="collection_point">Common Collection Hub</option>
                <option value="individual">Individual Shop Drops</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Notes for Nearby Shopkeepers</label>
            <textarea
              className="input h-20 resize-none text-xs"
              placeholder="Share details for neighbouring village stores..."
              value={newOrder.description}
              onChange={e => setNewOrder({ ...newOrder, description: e.target.value })}
            />
          </div>
          <div className="flex gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateModal(false)} className="btn-secondary flex-1 py-2.5 text-xs">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary flex-1 py-2.5 text-xs">
              {submitting ? 'Publishing...' : 'Publish Collective Order'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
