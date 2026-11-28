import { useEffect, useState } from 'react';
import { products as mockProducts } from '../data/products';
import { apiRequest, isApiUnavailable } from '../lib/api';

export function useProducts() {
  const [items, setItems] = useState(mockProducts);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    apiRequest('/products').then(data => { if (active) { setItems(data); setError(''); } }).catch(err => {
      if (!active) return;
      setItems(mockProducts);
      setError(isApiUnavailable(err) ? 'Server unavailable — showing saved catalog.' : err.message);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return { products: items, loading, error };
}
