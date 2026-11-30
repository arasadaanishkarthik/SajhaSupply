import { useCallback, useEffect, useState } from 'react';
import { getDefaultProductImage, products as mockProducts, resolveCategoryId } from '../data/products';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../lib/api';

export const DEMO_PRODUCTS_KEY = 'sajha_demo_products_v1';

const normalizeProduct = (p) => ({
  ...p,
  categoryId: p.categoryId || resolveCategoryId(p.category),
  image: p.image || getDefaultProductImage(p.category, p.name),
});

export function loadDemoProducts() {
  try {
    const raw = localStorage.getItem(DEMO_PRODUCTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.map(normalizeProduct);
    }
  } catch {
    // ignore storage errors
  }
  localStorage.setItem(DEMO_PRODUCTS_KEY, JSON.stringify(mockProducts));
  return mockProducts;
}

export function saveDemoProducts(list) {
  localStorage.setItem(DEMO_PRODUCTS_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event('sajha:products-updated'));
}

export function useProducts({ mine = false } = {}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [usingFallback, setUsingFallback] = useState(false);

  const loadLocal = useCallback(
    (params = {}) => {
      let list = loadDemoProducts();
      if (mine) {
        // Show primary supplier catalog items plus any newly added demo items
        const mineList = list.filter((p) => p.supplierId === 's2' || p.supplierId === 's1' || p.isDemoAdded);
        list = mineList.length > 0 ? mineList : list.slice(0, 8);
      }
      if (params.category && params.category !== 'all') {
        list = list.filter((p) => p.categoryId === params.category);
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        list = list.filter(
          (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
        );
      }
      setItems(list);
      setUsingFallback(true);
      setError('');
    },
    [mine]
  );

  const refresh = useCallback(
    async (params = {}) => {
      setLoading(true);
      if (isLocalDemoActive()) {
        loadLocal(params);
        setLoading(false);
        return;
      }
      try {
        const qs = new URLSearchParams();
        if (mine) qs.set('mine', 'true');
        if (params.category && params.category !== 'all') qs.set('category', params.category);
        if (params.search) qs.set('search', params.search);
        if (params.sort && params.sort !== 'default') qs.set('sort', params.sort);
        if (params.village) qs.set('village', params.village);
        const query = qs.toString() ? `?${qs.toString()}` : '';
        const data = await apiRequest(`/products${query}`);
        const list = Array.isArray(data) ? data.map(normalizeProduct) : [];
        const hasFilter = Boolean(
          (params.category && params.category !== 'all') || params.search || params.village
        );
        if (list.length === 0 && !mine && !hasFilter) {
          setItems(loadDemoProducts());
          setUsingFallback(true);
        } else {
          setItems(list);
          setUsingFallback(false);
        }
        setError('');
      } catch (err) {
        if (isApiUnavailable(err)) {
          loadLocal(params);
        } else {
          setError(err.message || 'Could not load products');
        }
      } finally {
        setLoading(false);
      }
    },
    [mine, loadLocal]
  );

  useEffect(() => {
    refresh();
    const onUpdated = () => refresh();
    window.addEventListener('sajha:products-updated', onUpdated);
    return () => window.removeEventListener('sajha:products-updated', onUpdated);
  }, [refresh]);

  return { products: items, setProducts: setItems, loading, error, usingFallback, refresh };
}
