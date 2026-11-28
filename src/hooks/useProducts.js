import { useCallback, useEffect, useState } from 'react';
import { products as mockProducts } from '../data/products';
import { apiRequest, isApiUnavailable } from '../lib/api';

export function useProducts({ mine = false } = {}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [usingFallback, setUsingFallback] = useState(false);

  const refresh = useCallback(async (params = {}) => {
    setLoading(true);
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
      if (isApiUnavailable(err) && !mine) {
        setItems(mockProducts);
        setUsingFallback(true);
        setError('Server unavailable — showing saved catalog preview.');
      } else {
        setError(err.message || 'Could not load products');
      }
    } finally {
      setLoading(false);
    }
  }, [mine]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { products: items, setProducts: setItems, loading, error, usingFallback, refresh };
}
