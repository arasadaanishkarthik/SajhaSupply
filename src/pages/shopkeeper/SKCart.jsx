import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShoppingCart, Trash2, Users, MessageSquare, ArrowRight, PackageCheck } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { apiRequest, isApiUnavailable, isLocalDemoActive, resolveMediaUrl } from '../../lib/api';
import { Modal } from '../../components/common/UIComponents';
import { toast } from 'sonner';

export default function SKCart() {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const {
    cart,
    totalItems,
    totalAmount,
    totalRetailAmount,
    validForCheckout,
    issues,
    updateQty,
    removeFromCart,
    clearCart,
    checkout,
  } = useCart();
  const navigate = useNavigate();

  const [deliveryMode, setDeliveryMode] = useState('collection_point');
  const [deliveryAddress, setDeliveryAddress] = useState(
    currentUser?.village ? `${currentUser.village} Village Hub` : ''
  );
  const [placing, setPlacing] = useState(false);
  const [quoteItem, setQuoteItem] = useState(null);
  const [quoteForm, setQuoteForm] = useState({ requestedQuantity: 50, proposedPrice: '', message: '' });

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setPlacing(true);
    try {
      await checkout({ deliveryMode, deliveryAddress });
      toast.success('Wholesale order placed! Payment status: Pending.');
      navigate('/dashboard/shopkeeper/tracking');
    } catch (err) {
      toast.error(err.message || 'Could not place wholesale order');
    } finally {
      setPlacing(false);
    }
  };

  const openQuoteModal = (item) => {
    setQuoteItem(item);
    setQuoteForm({
      requestedQuantity: Math.max(item.qty || 1, item.minBulkQty || 20),
      proposedPrice: item.bulkPrice || item.unitPrice || '',
      message: `Requesting collective/bulk quotation for ${item.name}`,
    });
  };

  const submitQuotation = async (e) => {
    e.preventDefault();
    if (!quoteItem) return;
    if (isLocalDemoActive()) {
      toast.success('Quotation request recorded (demo)');
      setQuoteItem(null);
      return;
    }
    try {
      await apiRequest('/enquiries', {
        method: 'POST',
        body: {
          productId: quoteItem.productId || quoteItem.id,
          requestedQuantity: Number(quoteForm.requestedQuantity),
          proposedPrice: Number(quoteForm.proposedPrice),
          message: quoteForm.message,
        },
      });
      toast.success('Quotation request sent to producer!');
      setQuoteItem(null);
    } catch (err) {
      if (isApiUnavailable(err)) {
        toast.success('Quotation request recorded (offline)');
        setQuoteItem(null);
      } else {
        toast.error(err.message || 'Could not send quotation request');
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/80">
        <div>
          <h2 className="text-2xl font-extrabold text-[#17251F] tracking-tight flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-forest-600" /> {t('cart.yourCart')}
          </h2>
          <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
            Review items, adjust quantities, join/create collective pools, request producer quotations, or place a wholesale order.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/dashboard/shopkeeper/products" className="btn-secondary text-xs px-3 py-2">
            + Add More Products
          </Link>
          {cart.length > 0 && (
            <button onClick={() => clearCart()} className="btn-secondary text-xs px-3 py-2 text-red-600 border-red-200 hover:bg-red-50">
              {t('cart.clearCart')}
            </button>
          )}
        </div>
      </div>

      {cart.length === 0 ? (
        <div className="glass-card p-12 text-center space-y-4 border border-white/80">
          <ShoppingCart className="w-12 h-12 text-forest-300 mx-auto" />
          <div className="text-lg font-bold text-[#17251F]">{t('cart.emptyCart')}</div>
          <p className="text-xs text-[#64746B] max-w-md mx-auto">
            Browse the FMCG catalog and click Add on any product to start building a collective pool or wholesale order.
          </p>
          <Link to="/dashboard/shopkeeper/products" className="btn-primary inline-flex items-center gap-2 text-xs px-5 py-2.5">
            Browse Products <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-3">
            {cart.map((item) => {
              const unitBulk = item.bulkPrice || item.unitPrice || 0;
              const minQty = item.minBulkQty || 1;
              const meetsMoq = item.qty >= minQty;
              return (
                <div key={item.itemId || item.id} className="glass-card p-4 border border-white/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={resolveMediaUrl(item.image)}
                      alt={item.name}
                      className="w-16 h-16 rounded-xl object-cover bg-gray-100 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#17251F] truncate">{item.name}</div>
                      <div className="text-xs text-[#64746B]">
                        ₹{unitBulk} bulk <span className="text-gray-400 line-through">₹{item.unitPrice}</span> · Min Collective MOQ: <strong>{minQty}</strong>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meetsMoq ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-800'}`}>
                          {meetsMoq ? 'MOQ Met' : `Need ${minQty - item.qty} more for direct bulk`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
                    <div className="flex items-center border border-gray-200 rounded-xl bg-white">
                      <button
                        type="button"
                        onClick={() => updateQty(item.itemId || item.id, Math.max(0, item.qty - 1))}
                        className="px-2.5 py-1 text-sm font-bold text-gray-600 hover:text-black"
                      >
                        -
                      </button>
                      <span className="px-2.5 text-xs font-bold text-[#17251F]">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.itemId || item.id, item.qty + 1)}
                        className="px-2.5 py-1 text-sm font-bold text-forest-700 hover:text-forest-900"
                      >
                        +
                      </button>
                    </div>

                    <div className="text-right min-w-[78px]">
                      <div className="font-extrabold text-sm text-forest-700">₹{(unitBulk * item.qty).toLocaleString('en-IN')}</div>
                      <div className="text-[10px] text-gray-400">Subtotal</div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard/shopkeeper/group-orders', { state: { preselectProductId: item.productId || item.id, prefillQty: item.qty } })}
                        className="btn-primary text-[11px] px-2.5 py-1.5 flex items-center gap-1"
                        title="Join or Create Collective Order"
                      >
                        <Users className="w-3 h-3" /> Collective Pool
                      </button>
                      <button
                        type="button"
                        onClick={() => openQuoteModal(item)}
                        className="btn-secondary text-[11px] px-2.5 py-1.5 flex items-center gap-1"
                        title="Request Quotation"
                      >
                        <MessageSquare className="w-3 h-3" /> Quote
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.itemId || item.id)}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleCheckout} className="lg:col-span-4 glass-card p-5 border border-white/80 space-y-4">
            <h3 className="font-bold text-base text-[#17251F] flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-forest-600" /> Order Summary
            </h3>
            <div className="space-y-2 text-xs border-b border-gray-100 pb-3">
              <div className="flex justify-between text-[#64746B]">
                <span>Total Units</span>
                <span className="font-bold text-[#17251F]">{totalItems}</span>
              </div>
              <div className="flex justify-between text-[#64746B]">
                <span>{t('cart.wholesaleSavings')}</span>
                <span className="font-bold text-amber-600">₹{Math.max(0, totalRetailAmount - totalAmount).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-[#17251F] pt-1">
                <span>{t('cart.totalEstimate')}</span>
                <span className="text-forest-700">₹{totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div>
              <label className="label">{t('cart.deliveryMode')}</label>
              <select className="input text-xs" value={deliveryMode} onChange={(e) => setDeliveryMode(e.target.value)}>
                <option value="collection_point">{t('cart.collectionHubDelivery')}</option>
                <option value="individual">{t('cart.individualDelivery')}</option>
              </select>
            </div>

            <div>
              <label className="label">{t('cart.deliveryAddress')}</label>
              <input
                className="input text-xs"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Village Hub or Shop Address"
                required
              />
            </div>

            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
              Payment will be recorded as <strong>Pending</strong> until confirmed on delivery or invoice settlement.
            </div>

            <button
              type="submit"
              disabled={placing || (!validForCheckout && issues?.length > 0)}
              className="btn-primary w-full py-2.5 text-xs flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              {placing ? t('cart.placingOrder') : t('cart.placeOrder')}
            </button>
            {issues?.length > 0 && (
              <div className="text-[11px] text-amber-700">
                Tip: If MOQ is not met individually, click <strong>Collective Pool</strong> on any item above to pool demand with nearby shopkeepers!
              </div>
            )}
          </form>
        </div>
      )}

      <Modal isOpen={!!quoteItem} onClose={() => setQuoteItem(null)} title={`Request Quotation: ${quoteItem?.name || ''}`}>
        {quoteItem && (
          <form onSubmit={submitQuotation} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Quantity ({quoteItem.unit || 'units'})</label>
                <input
                  type="number"
                  min={1}
                  className="input"
                  value={quoteForm.requestedQuantity}
                  onChange={(e) => setQuoteForm((f) => ({ ...f, requestedQuantity: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="label">Proposed Price (₹/unit)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  className="input"
                  value={quoteForm.proposedPrice}
                  onChange={(e) => setQuoteForm((f) => ({ ...f, proposedPrice: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div>
              <label className="label">Notes for Producer</label>
              <textarea
                className="input h-20 resize-none text-xs"
                value={quoteForm.message}
                onChange={(e) => setQuoteForm((f) => ({ ...f, message: e.target.value }))}
                required
              />
            </div>
            <div className="flex gap-2.5">
              <button type="button" onClick={() => setQuoteItem(null)} className="btn-secondary flex-1 py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-primary flex-1 py-2 text-xs">Send Quotation Request</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
