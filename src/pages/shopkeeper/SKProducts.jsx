import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ShoppingCart, Eye, MapPin, Star } from 'lucide-react';
import { categories } from '../../data/products';
import { useProducts } from '../../hooks/useProducts';
import { useCart } from '../../context/CartContext';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { SearchBar, Modal } from '../../components/common/UIComponents';
import { Tabs08 } from '../../components/ui/tabs-08';
import { toast } from 'sonner';

export default function SKProducts() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('all');
  const [sort, setSort] = useState('default');
  const [villageFilter, setVillageFilter] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [detailProduct, setDetailProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const { products, loading, refresh } = useProducts();
  const { addToCart, totalItems } = useCart();

  const filtered = products
    .filter(p => cat === 'all' || p.categoryId === cat)
    .filter(p => !villageFilter || `${p.location || ''} ${(p.serviceVillages || []).join(' ')}`.toLowerCase().includes(villageFilter.toLowerCase()))
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.category.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sort === 'price-asc') return a.bulkPrice - b.bulkPrice;
      if (sort === 'price-desc') return b.bulkPrice - a.bulkPrice;
      if (sort === 'rating') return b.rating - a.rating;
      return 0;
    });

  const handleAdd = async (product) => {
    try {
      await addToCart(product, 1);
      toast.success(`${product.name} added to collective purchase list`);
    } catch (err) {
      toast.error(err.message || 'Could not add product');
    }
  };

  const openDetails = async (product) => {
    setDetailProduct(product);
    try {
      const list = await apiRequest(`/products/${product.id}/reviews`, { auth: false });
      setReviews(Array.isArray(list) ? list : []);
    } catch {
      setReviews([]);
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!detailProduct) return;
    try {
      await apiRequest(`/products/${detailProduct.id}/reviews`, {
        method: 'POST',
        body: reviewForm,
      });
      toast.success('Review submitted');
      setReviewForm({ rating: 5, comment: '' });
      const list = await apiRequest(`/products/${detailProduct.id}/reviews`, { auth: false });
      setReviews(Array.isArray(list) ? list : []);
      refresh();
    } catch (err) {
      toast.error(err.message || 'Could not save review');
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/80">
        <div>
          <span className="badge bg-forest-100/80 text-forest-800 border border-forest-200 mb-1.5">
            {t('marketplace.verifiedInventoryBadge', 'Verified Supplier Inventory')}
          </span>
          <h2 className="text-2xl font-extrabold text-[#17251F] tracking-tight">{t('marketplace.catalogTitle')}</h2>
          <p className="text-xs sm:text-sm text-[#64746B] mt-0.5">
            {t('marketplace.catalogSubtitle', 'Compare individual vs. bulk price points and order wholesale lots for your village shop')}
          </p>
        </div>
        <Link
          to="/dashboard/shopkeeper/cart"
          className="btn-primary inline-flex items-center gap-2 text-xs px-4 py-2.5 self-start sm:self-auto shadow-md"
        >
          <ShoppingCart className="w-4 h-4" />
          <span>{t('cart.yourCart')} ({totalItems || 0})</span>
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1"><SearchBar value={search} onChange={setSearch} placeholder={t('marketplace.searchPlaceholder', 'Search rice, atta, cooking oil, dairy, snacks...')} /></div>
        <div className="relative sm:w-44">
          <input
            type="text"
            className="input pl-9 text-xs"
            placeholder={t('marketplace.villageFilterPlaceholder', 'Village / Hub...')}
            value={villageFilter}
            onChange={e => setVillageFilter(e.target.value)}
          />
          <MapPin className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        </div>
        <select className="input sm:w-48 text-xs font-semibold" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="default">{t('marketplace.sortDefault', 'Sort by: Relevance')}</option>
          <option value="price-asc">{t('marketplace.sortPriceAsc', 'Bulk Price: Low to High')}</option>
          <option value="price-desc">{t('marketplace.sortPriceDesc', 'Bulk Price: High to Low')}</option>
          <option value="rating">{t('marketplace.sortRating', 'Top Rated by Shopkeepers')}</option>
        </select>
      </div>

      <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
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
            <span>{c.icon}</span> {t(`categories.${c.id}`, c.name)}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="text-xs text-[#64746B] font-medium">
          {loading ? t('marketplace.loadingInventory', 'Loading live inventory...') : t('marketplace.productsCount', '{{count}} products available for procurement', { count: filtered.length })}
        </div>
        <Tabs08 value={viewMode} onValueChange={setViewMode} />
      </div>

      {viewMode === 'grid' && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((p, i) => (
            <motion.div
              key={p.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.02 }}
              whileHover={{ y: -3 }}
              className="glass-card overflow-hidden group flex flex-col justify-between border border-white/80"
            >
              <div className="relative h-36 bg-gray-100/50 overflow-hidden">
                <img
                  src={resolveMediaUrl(p.image)}
                  alt={p.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={e => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="300" height="200" fill="#E8F2EA"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#174C38" font-family="sans-serif" font-size="22" font-weight="bold">${p.name.slice(0, 18)}</text></svg>`)}`;
                  }}
                />
                <span className="absolute top-2 left-2 bg-white/90 backdrop-blur-sm text-forest-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-white/80">
                  MOQ: {p.minBulkQty}
                </span>
              </div>

              <div className="p-3.5 flex flex-col justify-between flex-1">
                <div>
                  <div className="text-[11px] text-[#64746B] mb-0.5">{p.category}</div>
                  <div className="font-bold text-[#17251F] text-sm leading-snug line-clamp-1">{p.name}</div>
                  <div className="text-xs text-[#64746B] mb-2">{p.variant} · {p.supplier}</div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <div className="text-xs text-gray-400 line-through">₹{p.unitPrice}</div>
                      <div className="font-extrabold text-forest-700 text-sm">₹{p.bulkPrice} <span className="text-[10px] font-normal text-forest-600">bulk</span></div>
                    </div>
                    <div className="text-[11px] font-bold text-amber-600 bg-amber-50/80 px-2 py-0.5 rounded-md border border-amber-100">
                      Save ₹{Math.max(0, p.unitPrice - p.bulkPrice)}
                    </div>
                  </div>

                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleAdd(p)}
                      className="btn-primary flex-1 flex items-center justify-center gap-1 py-2 text-xs shadow-xs"
                    >
                      <ShoppingCart className="w-3 h-3" /> Add
                    </button>
                    <button
                      onClick={() => openDetails(p)}
                      className="p-2 bg-white/70 hover:bg-white rounded-xl border border-white/80 text-[#64746B] hover:text-[#17251F] transition-colors"
                      title="View details"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {viewMode === 'list' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((p, i) => (
            <motion.div
              key={p.id}
              layout
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.015 }}
              className="glass-card p-3 flex items-center gap-3.5 border border-white/80 hover:border-forest-200 transition-colors"
            >
              <img
                src={resolveMediaUrl(p.image)}
                alt={p.name}
                className="w-24 h-24 rounded-xl object-cover shrink-0 bg-gray-100"
                onError={e => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" fill="#E8F2EA"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#174C38" font-family="sans-serif" font-size="14" font-weight="bold">${p.name.slice(0, 12)}</text></svg>`)}`;
                }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[10px] font-semibold text-forest-700 bg-forest-50 px-2 py-0.5 rounded-full">{p.category}</span>
                  <span className="text-[10px] font-bold text-gray-500">MOQ: {p.minBulkQty}</span>
                </div>
                <div className="font-bold text-[#17251F] text-sm truncate">{p.name}</div>
                <div className="text-xs text-[#64746B] truncate">{p.variant} · {p.supplier}</div>
                <div className="flex items-center justify-between gap-2 mt-2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-extrabold text-forest-700 text-sm">₹{p.bulkPrice}</span>
                    <span className="text-xs text-gray-400 line-through">₹{p.unitPrice}</span>
                    <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">
                      Save ₹{Math.max(0, p.unitPrice - p.bulkPrice)}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button onClick={() => handleAdd(p)} className="btn-primary px-3 py-1.5 text-xs flex items-center gap-1">
                      <ShoppingCart className="w-3 h-3" /> Add
                    </button>
                    <button onClick={() => openDetails(p)} className="p-1.5 bg-white/70 hover:bg-white rounded-lg border border-gray-200 text-[#64746B]" title="View details">
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {viewMode === 'rows' && (
        <div className="space-y-2">
          {filtered.map((p, i) => (
            <motion.div
              key={p.id}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.01 }}
              className="glass-card px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 border border-white/80 hover:border-forest-200 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <img
                  src={resolveMediaUrl(p.image)}
                  alt={p.name}
                  className="w-11 h-11 rounded-lg object-cover shrink-0 bg-gray-100"
                  onError={e => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" fill="#E8F2EA"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#174C38" font-family="sans-serif" font-size="11" font-weight="bold">${p.name.slice(0, 8)}</text></svg>`)}`;
                  }}
                />
                <div className="min-w-0">
                  <div className="font-bold text-[#17251F] text-sm truncate">{p.name}</div>
                  <div className="text-xs text-[#64746B] truncate">{p.variant} · {p.supplier} · MOQ {p.minBulkQty}</div>
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right">
                  <div className="font-extrabold text-forest-700 text-sm">₹{p.bulkPrice} <span className="text-[10px] font-normal text-gray-500">bulk</span></div>
                  <div className="text-[11px] text-gray-400 line-through">₹{p.unitPrice}</div>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => handleAdd(p)} className="btn-primary px-3 py-1.5 text-xs flex items-center gap-1">
                    <ShoppingCart className="w-3 h-3" /> Add
                  </button>
                  <button onClick={() => openDetails(p)} className="p-1.5 bg-white/70 hover:bg-white rounded-lg border border-gray-200 text-[#64746B]" title="View details">
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <Modal isOpen={!!detailProduct} onClose={() => setDetailProduct(null)} title={detailProduct?.name}>
        {detailProduct && (
          <div className="space-y-4">
            <div className="h-44 rounded-xl overflow-hidden bg-gray-100">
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
                <div className="text-xs text-[#64746B] mt-0.5">Supplier: {detailProduct.supplier} · {detailProduct.category}</div>
              </div>
              <div className="text-right">
                <div className="text-base font-extrabold text-forest-700">₹{detailProduct.bulkPrice} / {detailProduct.unit}</div>
                <div className="text-xs text-gray-400 line-through">Standard: ₹{detailProduct.unitPrice}</div>
              </div>
            </div>
            <p className="text-xs text-[#64746B] leading-relaxed">{detailProduct.description}</p>
            <div className="p-3 bg-forest-50/80 rounded-xl border border-forest-100 text-xs text-forest-800 space-y-1">
              <div>• Minimum collective threshold: <strong>{detailProduct.minBulkQty} {detailProduct.unit}</strong></div>
              <div>• Available stock: <strong>{detailProduct.stock} {detailProduct.unit}</strong></div>
              {detailProduct.bulkTiers?.length > 0 && (
                <div>• Bulk tiers: {detailProduct.bulkTiers.map(t => `${t.label} (${t.minQty}+ @ ₹${t.price})`).join(', ')}</div>
              )}
            </div>

            <div className="border-t border-gray-100 pt-3 space-y-2">
              <div className="text-xs font-bold text-[#17251F] flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> Reviews ({reviews.length})
              </div>
              {reviews.slice(0, 3).map(r => (
                <div key={r._id} className="text-xs bg-page p-2 rounded-lg border border-gray-100">
                  <strong>{r.reviewerName}</strong> · ★ {r.rating} {r.comment ? `— ${r.comment}` : ''}
                </div>
              ))}
              <form onSubmit={submitReview} className="flex gap-2">
                <select
                  className="input w-20 text-xs"
                  value={reviewForm.rating}
                  onChange={e => setReviewForm(f => ({ ...f, rating: Number(e.target.value) }))}
                >
                  {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>★ {n}</option>)}
                </select>
                <input
                  className="input flex-1 text-xs"
                  placeholder="Write a product review..."
                  value={reviewForm.comment}
                  onChange={e => setReviewForm(f => ({ ...f, comment: e.target.value }))}
                />
                <button type="submit" className="btn-secondary text-xs px-3">Rate</button>
              </form>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button onClick={() => setDetailProduct(null)} className="btn-secondary flex-1 py-2 text-xs">Close</button>
              <button
                onClick={() => { handleAdd(detailProduct); setDetailProduct(null); }}
                className="btn-primary flex-1 py-2 text-xs flex items-center justify-center gap-1.5"
              >
                <ShoppingCart className="w-3.5 h-3.5" /> Add to Cart
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
