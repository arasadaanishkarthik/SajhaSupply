import { useCallback, useEffect, useState } from 'react';
import { products as mockProducts } from '../data/products';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../lib/api';

export const DEMO_PRODUCTS_KEY = 'sajha_demo_products_v1';

export function loadDemoProducts() {
  try {
    const raw = localStorage.getItem(DEMO_PRODUCTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  localStorage.setItem(DEMO_PRODUCTS_KEY, JSON.stringify(mockProducts));
  return mockProducts;
}

export function saveDemoProducts(list) {
  localStorage.setItem(DEMO_PRODUCTS_KEY, JSON.stringify(list));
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
        setItems(Array.isArray(data) ? data : []);
        setError('');
        setUsingFallback(false);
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
  }, [refresh]);

  return { products: items, setProducts: setItems, loading, error, usingFallback, refresh };
}
