import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ShoppingCart, Star, MapPin, Package, ShieldCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import Footer from '../../components/layout/Footer';
import { apiRequest, resolveMediaUrl } from '../../lib/api';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { products as fallbackProducts } from '../../data/products';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { currentUser } = useAuth();

  const [product, setProduct] = useState(null);
  const [supplier, setSupplier] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest(`/products/${id}`)
      .then(async (prod) => {
        if (!active) return;
        setProduct(prod);
        setQty(Math.max(1, prod.minBulkQty || prod.minimumOrderQuantity || 1));
        const [revList, supList] = await Promise.all([
          apiRequest(`/products/${prod.id}/reviews`).catch(() => []),
          apiRequest('/products/suppliers').catch(() => []),
        ]);
        if (!active) return;
        setReviews(Array.isArray(revList) ? revList : []);
        const matchedSup = (Array.isArray(supList) ? supList : []).find(
          (s) => s.id === prod.supplierId || s.name === prod.supplier,
        );
        setSupplier(matchedSup || null);
      })
      .catch(() => {
        const local = fallbackProducts.find((p) => p.id === id);
        if (active && local) {
          setProduct(local);
          setQty(Math.max(1, local.minBulkQty || 1));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  const handleAdd = async () => {
    if (!product) return;
    try {
      await addToCart(product, qty);
      toast.success(`${product.name} (${qty}) added to cart`);
    } catch (err) {
      toast.error(err.message || 'Could not add to cart');
    }
  };

  const handleReview = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      toast.info('Sign in to leave a review');
      navigate('/login');
      return;
    }
    try {
      await apiRequest(`/products/${product.id}/reviews`, {
        method: 'POST',
        body: reviewForm,
      });
      toast.success('Review saved');
      setReviewForm({ rating: 5, comment: '' });
      const updated = await apiRequest(`/products/${product.id}/reviews`).catch(() => []);
      setReviews(Array.isArray(updated) ? updated : []);
    } catch (err) {
      toast.error(err.message || 'Could not save review');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen pt-32 flex items-center justify-center bg-[#F8FAF8]">
        <div className="animate-spin w-8 h-8 border-4 border-forest-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen pt-32 px-4 bg-[#F8FAF8] text-center space-y-4">
        <h1 className="text-xl font-bold text-[#17251F]">Product not found</h1>
        <Link to="/explore" className="btn-primary inline-block text-xs px-5 py-2.5">{t('nav.exploreProducts')}</Link>
      </div>
    );
  }

  const moq = product.minBulkQty || product.minimumOrderQuantity || 1;
  const activeTier = [...(product.bulkTiers || [])]
    .sort((a, b) => Number(b.minQty) - Number(a.minQty))
    .find((tier) => qty >= Number(tier.minQty));
  const displayUnitPrice = qty >= moq
    ? (activeTier ? activeTier.price : product.bulkPrice)
    : product.unitPrice;

  return (
    <div className="min-h-screen bg-[#F8FAF8] relative overflow-hidden">
      <div className="ambient-glow-tl" />
      <div className="ambient-glow-br" />
      <div className="relative z-10 pt-28 pb-16 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-forest-700 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> {t('common.back')}
        </button>

        <div className="grid lg:grid-cols-2 gap-8">
          <div className="glass-card overflow-hidden border border-white/80 h-80 sm:h-[420px]">
            <img
              src={resolveMediaUrl(product.image)}
              alt={product.name}
              className="w-full h-full object-cover"
              onError={(e) => { e.target.src = `https://placehold.co/600x450/E8F2EA/174C38?text=${encodeURIComponent(product.name)}`; }}
            />
          </div>

          <div className="glass-card p-6 sm:p-8 border border-white/80 space-y-5">
            <div>
              <span className="badge bg-forest-100 text-forest-800 border border-forest-200 mb-2">{product.category}</span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17251F]">{product.name}</h1>
              <p className="text-xs sm:text-sm text-[#64746B] mt-1">{product.variant} · {product.unit}</p>
            </div>

            <div className="flex items-end gap-4 pb-4 border-b border-gray-100">
              <div>
                <div className="text-xs text-[#64746B]">{qty >= moq ? t('marketplace.bulkPrice') : t('marketplace.retailPrice')}</div>
                <div className="text-3xl font-extrabold text-forest-700">₹{displayUnitPrice}</div>
              </div>
              {displayUnitPrice < product.unitPrice && (
                <div className="text-sm text-gray-400 line-through mb-1">₹{product.unitPrice}</div>
              )}
              <div className="ml-auto text-right text-xs text-[#64746B]">
                <div>{t('marketplace.moq')}: <strong className="text-[#17251F]">{moq} {product.unit}</strong></div>
                <div>{t('marketplace.stockAvailable')}: <strong className="text-[#17251F]">{product.stock} {product.unit}</strong></div>
              </div>
            </div>

            <p className="text-sm text-[#64746B] leading-relaxed">{product.description}</p>

            {Array.isArray(product.bulkTiers) && product.bulkTiers.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#17251F]">{t('marketplace.bulkTiers')}</div>
                <div className="grid grid-cols-3 gap-2">
                  {product.bulkTiers.map((tier, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-forest-50/70 border border-forest-100 text-xs">
                      <div className="font-bold text-forest-800">{tier.label}</div>
                      <div className="text-[11px] text-[#64746B]">{tier.minQty}+ {product.unit}</div>
                      <div className="font-extrabold text-forest-700 mt-0.5">₹{tier.price}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="flex items-center border border-gray-200 rounded-xl bg-white px-2">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-2.5 py-2 font-bold text-gray-600">-</button>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, product.stock || 9999)}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-14 text-center text-sm font-bold focus:outline-none"
                />
                <button type="button" onClick={() => setQty((q) => q + 1)} className="px-2.5 py-2 font-bold text-forest-700">+</button>
              </div>
              <button type="button" onClick={handleAdd} className="btn-primary flex-1 py-3 flex items-center justify-center gap-2 text-xs">
                <ShoppingCart className="w-4 h-4" /> {t('marketplace.addToCart')}
              </button>
              <Link
                to="/dashboard/shopkeeper/group-orders"
                className="btn-secondary py-3 px-4 text-xs flex items-center gap-1.5"
              >
                <Users className="w-4 h-4" /> {t('marketplace.createGroupPool')}
              </Link>
            </div>
          </div>
        </div>

        {/* Supplier card + Reviews */}
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="glass-card p-6 border border-white/80 space-y-3">
            <h2 className="font-bold text-sm text-[#17251F] flex items-center gap-2">
              <Package className="w-4 h-4 text-forest-600" /> {t('marketplace.supplierInfo')}
            </h2>
            <div className="text-base font-bold text-[#17251F]">{supplier?.name || product.supplier}</div>
            <div className="text-xs text-[#64746B] flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-forest-600" /> {supplier?.location || product.location || 'Regional Hub'}
            </div>
            {supplier?.verified !== false && (
              <span className="inline-flex items-center gap-1 text-[11px] bg-green-100 text-green-800 px-2.5 py-0.5 rounded-full font-bold">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified Supplier
              </span>
            )}
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-[#64746B]">
              <div>{t('marketplace.deliveryDays')}: <strong>{supplier?.deliveryDays || 3}d</strong></div>
              <div>{t('marketplace.minOrder')}: <strong>₹{supplier?.minOrderValue || 0}</strong></div>
            </div>
          </div>

          <div className="lg:col-span-2 glass-card p-6 border border-white/80 space-y-4">
            <h2 className="font-bold text-sm text-[#17251F] flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" /> {t('marketplace.reviews')} ({reviews.length})
            </h2>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {reviews.map((r) => (
                <div key={r._id} className="p-3 bg-white/60 rounded-xl border border-gray-100 text-xs">
                  <div className="font-bold text-[#17251F]">{r.reviewerName} · ★ {r.rating}</div>
                  {r.comment && <div className="text-[#64746B] mt-0.5">{r.comment}</div>}
                </div>
              ))}
              {reviews.length === 0 && <p className="text-xs text-[#64746B]">{t('common.noData')}</p>}
            </div>
            <form onSubmit={handleReview} className="flex gap-2">
              <select
                className="input w-20 text-xs"
                value={reviewForm.rating}
                onChange={(e) => setReviewForm((p) => ({ ...p, rating: Number(e.target.value) }))}
              >
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>★ {n}</option>)}
              </select>
              <input
                className="input flex-1 text-xs"
                placeholder={t('marketplace.writeReview')}
                value={reviewForm.comment}
                onChange={(e) => setReviewForm((p) => ({ ...p, comment: e.target.value }))}
              />
              <button type="submit" className="btn-secondary text-xs px-4">{t('marketplace.rate')}</button>
            </form>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
