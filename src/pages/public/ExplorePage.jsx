import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Footer from '../../components/layout/Footer';
import { categories } from '../../data/products';
import { useProducts } from '../../hooks/useProducts';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { resolveMediaUrl } from '../../lib/api';
import { SearchBar, Modal } from '../../components/common/UIComponents';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingCart, X, Eye, MapPin } from 'lucide-react';
import { toast } from 'sonner';

export default function ExplorePage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('all');
  const [villageFilter, setVillageFilter] = useState('');
  const [page, setPage] = useState(1);
  const [cartOpen, setCartOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState('individual');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const { products, loading } = useProducts();
  const { currentUser } = useAuth();
  const { addToCart, cart, removeFromCart, updateQty, totalItems, totalAmount, totalSavings, checkout } = useCart();
  const navigate = useNavigate();

  const filtered = products
    .filter(p => cat === 'all' || p.categoryId === cat)
    .filter(p => !villageFilter || `${p.location || ''} ${(p.serviceVillages || []).join(' ')}`.toLowerCase().includes(villageFilter.toLowerCase()))
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.category.toLowerCase().includes(search.toLowerCase()));

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleAdd = async (p) => {
    try {
      await addToCart(p, 1);
      toast.success(`Added ${p.name} to cart`);
    } catch (err) {
      toast.error(err.message || 'Could not add item to cart');
    }
  };

  const handleCheckout = async () => {
    if (!currentUser) {
      toast.info('Please sign in as a shopkeeper to complete checkout');
      setCartOpen(false);
      navigate('/login');
      return;
    }
    setCheckingOut(true);
    try {
      const res = await checkout({
        deliveryMode,
        deliveryAddress: deliveryAddress.trim(),
      });
      toast.success(`Order placed! ${res?.orders?.length || 1} order(s) created.`);
      setCartOpen(false);
      if (currentUser.role === 'shopkeeper') navigate('/dashboard/shopkeeper/tracking');
    } catch (err) {
      toast.error(err.message || 'Checkout failed');
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] relative overflow-hidden">
      <div className="ambient-glow-tl" />
      <div className="ambient-glow-br" />

      <div className="relative z-10 pt-28 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <span className="badge bg-forest-100/80 text-forest-800 border border-forest-200 mb-2">
                FMCG Wholesale Catalog
              </span>
              <h1 className="page-heading text-[#17251F]">Explore Products</h1>
              <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
                Browse FMCG commodities available for collective village orders and wholesale delivery
              </p>
            </div>
            {totalItems > 0 && (
              <button
                onClick={() => setCartOpen(true)}
                className="btn-primary flex items-center gap-2 relative shadow-md self-start sm:self-auto"
              >
                <ShoppingCart className="w-4 h-4" /> Cart ({totalItems}) · ₹{totalAmount.toLocaleString()}
              </button>
            )}
          </div>

          <div className="grid sm:grid-cols-4 gap-3 mb-5">
            <div className="sm:col-span-3">
              <SearchBar value={search} onChange={setSearch} placeholder="Search products by brand, commodity name, or category..." />
            </div>
            <div className="relative">
              <input
                type="text"
                value={villageFilter}
                onChange={e => setVillageFilter(e.target.value)}
                placeholder="Filter by village/hub..."
                className="input pl-9 text-xs"
              />
              <MapPin className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2 mb-6">
            {categories.map(c => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all ${
                  cat === c.id
                    ? 'bg-forest-600 text-white border-forest-600 shadow-xs'
                    : 'bg-white/60 text-[#64746B] border-white/80 hover:bg-white/90'
                }`}
              >
                <span>{c.icon}</span> {c.name}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-[#64746B]">Loading catalog...</div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {paginatedProducts.map((p, i) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.02 }}
                  whileHover={{ y: -3 }}
                  className="glass-card overflow-hidden group flex flex-col justify-between"
                >
                  <div className="relative h-36 bg-gray-100/50 overflow-hidden">
                    <Link to={`/products/${p.id}`}>
                      <img
                        src={resolveMediaUrl(p.image)}
                        alt={p.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={e => { e.target.src = `https://placehold.co/300x200/E8F2EA/174C38?text=${encodeURIComponent(p.name[0])}`; }}
                      />
                    </Link>
                    <button
                      onClick={() => setDetailProduct(p)}
                      className="absolute top-2 right-2 p-1.5 bg-white/80 backdrop-blur-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity text-gray-700 hover:text-forest-700 shadow-xs"
                      title={t('marketplace.viewDetails')}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="p-3.5 flex flex-col justify-between flex-1">
                    <div>
                      <div className="text-[11px] font-medium text-[#64746B] mb-0.5">{p.category}</div>
                      <Link to={`/products/${p.id}`} className="font-bold text-[#17251F] text-sm leading-snug line-clamp-1 hover:text-forest-700">{p.name}</Link>
                      <div className="text-xs text-[#64746B] mt-0.5 mb-2">{p.variant} · {p.supplier}</div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <div className="text-xs text-gray-400 line-through">₹{p.unitPrice}</div>
                          <div className="font-extrabold text-forest-700 text-sm">₹{p.bulkPrice} <span className="text-[10px] font-normal text-forest-600">{t('marketplace.bulkPrice')}</span></div>
                        </div>
                        <div className="text-[11px] font-bold text-amber-600 bg-amber-50/80 px-2 py-0.5 rounded-md border border-amber-100">
                          {t('marketplace.savePerUnit')} ₹{Math.max(0, p.unitPrice - p.bulkPrice)}
                        </div>
                      </div>

                      <button
                        onClick={() => handleAdd(p)}
                        className="btn-primary w-full flex items-center justify-center gap-1.5 py-2 text-xs"
                      >
                        <ShoppingCart className="w-3 h-3" /> {t('marketplace.addToCart')}
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
          {!loading && totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-6 text-xs">
              <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={safePage <= 1} className="btn-secondary py-1.5 px-3 disabled:opacity-50">{t('common.prevPage')}</button>
              <span className="font-semibold text-[#64746B]">{t('common.page')} {safePage} / {totalPages}</span>
              <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="btn-secondary py-1.5 px-3 disabled:opacity-50">{t('common.nextPage')}</button>
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={!!detailProduct} onClose={() => setDetailProduct(null)} title={detailProduct?.name}>
        {detailProduct && (
          <div className="space-y-4">
            <div className="h-48 rounded-xl overflow-hidden bg-gray-100">
              <img
                src={resolveMediaUrl(detailProduct.image)}
                alt={detailProduct.name}
                className="w-full h-full object-cover"
                onError={e => { e.target.src = `https://placehold.co/400x200/E8F2EA/174C38?text=${encodeURIComponent(detailProduct.name)}`; }}
              />
            </div>
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-base text-[#17251F]">{detailProduct.name} ({detailProduct.variant})</h3>
                <div className="text-xs text-[#64746B] mt-0.5">Supplier: {detailProduct.supplier} · Category: {detailProduct.category}</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-extrabold text-forest-700">₹{detailProduct.bulkPrice} / {detailProduct.unit}</div>
                <div className="text-xs text-gray-400 line-through">Retail: ₹{detailProduct.unitPrice}</div>
              </div>
            </div>
            <p className="text-xs text-[#64746B] leading-relaxed">{detailProduct.description}</p>
            <div className="p-3 bg-forest-50/80 rounded-xl border border-forest-100 text-xs text-forest-800 space-y-1">
              <div>✓ Minimum collective volume threshold: <strong>{detailProduct.minBulkQty} units</strong></div>
              <div>✓ Stock ready at central distribution hub: <strong>{detailProduct.stock} units</strong></div>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button onClick={() => setDetailProduct(null)} className="btn-secondary flex-1 py-2.5 text-xs">Close</button>
              <button
                onClick={() => { handleAdd(detailProduct); setDetailProduct(null); }}
                className="btn-primary flex-1 py-2.5 text-xs flex items-center justify-center gap-1.5"
              >
                <ShoppingCart className="w-3.5 h-3.5" /> Add to Order
              </button>
            </div>
          </div>
        )}
      </Modal>

      <AnimatePresence>
        {cartOpen && (
          <div className="fixed inset-0 z-50 flex justify-end" onClick={() => setCartOpen(false)}>
            <div className="absolute inset-0 bg-black/35 backdrop-blur-xs" />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="relative bg-white/95 backdrop-blur-2xl w-full max-w-sm h-full overflow-y-auto shadow-2xl flex flex-col justify-between"
              onClick={e => e.stopPropagation()}
            >
              <div>
                <div className="p-4 border-b border-gray-100/80 flex items-center justify-between">
                  <h2 className="font-bold text-[#17251F] text-base flex items-center gap-2">
                    <ShoppingCart className="w-4 h-4 text-forest-600" /> Cart ({totalItems} items)
                  </h2>
                  <button onClick={() => setCartOpen(false)} className="p-1 hover:bg-gray-100 rounded-lg text-[#64746B]">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4 space-y-3">
                  {cart.map(item => (
                    <div key={item.itemId || item.id} className="flex items-center gap-3 p-3 bg-page border border-gray-100 rounded-xl">
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-[#17251F] truncate">{item.name}</div>
                        <div className="text-[11px] text-[#64746B]">
                          ₹{item.appliedUnitPrice || item.bulkPrice || item.unitPrice} each
                          {item.tierLabel ? ` · ${item.tierLabel}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 bg-white px-1.5 py-0.5 rounded-lg border border-gray-200">
                        <button onClick={() => updateQty(item.itemId || item.id, item.qty - 1).catch(err => toast.error(err.message))} className="w-5 h-5 text-xs text-gray-500 hover:text-black font-bold">-</button>
                        <span className="text-xs font-bold px-1">{item.qty}</span>
                        <button onClick={() => updateQty(item.itemId || item.id, item.qty + 1).catch(err => toast.error(err.message))} className="w-5 h-5 text-xs text-forest-700 hover:text-forest-900 font-bold">+</button>
                      </div>
                      <button onClick={() => removeFromCart(item.itemId || item.id).catch(err => toast.error(err.message))} className="text-red-400 hover:text-red-600 p-1">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 border-t border-gray-100 bg-white/60 space-y-3">
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-[#17251F]">{t('cart.deliveryMode')}</label>
                  <select className="input text-xs py-1.5" value={deliveryMode} onChange={e => setDeliveryMode(e.target.value)}>
                    <option value="individual">{t('cart.individualDelivery')}</option>
                    <option value="collection_point">{t('cart.collectionHubDelivery')}</option>
                  </select>
                  <input
                    className="input text-xs py-1.5"
                    placeholder={t('cart.deliveryAddress')}
                    value={deliveryAddress}
                    onChange={e => setDeliveryAddress(e.target.value)}
                  />
                </div>
                {totalSavings > 0 && (
                  <div className="flex justify-between text-xs text-forest-700 font-bold">
                    <span>{t('cart.wholesaleSavings')}</span>
                    <span>₹{totalSavings.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-extrabold text-[#17251F] text-base">
                  <span>{t('cart.totalEstimate')}</span>
                  <span className="text-forest-700">₹{totalAmount.toLocaleString()}</span>
                </div>
                <button
                  onClick={handleCheckout}
                  disabled={checkingOut}
                  className="btn-primary w-full py-3 text-xs disabled:opacity-60"
                >
                  {checkingOut ? t('cart.placingOrder') : currentUser ? t('cart.placeOrder') : t('common.login')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  );
}
