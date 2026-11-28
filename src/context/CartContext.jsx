import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getAuthToken } from '../lib/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);
const GUEST_CART_KEY = 'sajha_guest_cart';

export function CartProvider({ children }) {
  const { currentUser, authMode } = useAuth();
  const [cart, setCart] = useState([]);
  const [summary, setSummary] = useState({
    totalItems: 0,
    totalAmount: 0,
    totalRetailAmount: 0,
    totalSavings: 0,
    validForCheckout: false,
    issues: [],
  });
  const [loading, setLoading] = useState(false);

  const isSupabaseAuthenticated = Boolean(currentUser && authMode === 'supabase' && !currentUser.isLocalDemo);

  const applyServerCart = useCallback((data) => {
    const items = (data?.items || []).map((item) => ({
      ...item,
      id: item.productId || item.id,
      qty: item.quantity ?? item.qty ?? 1,
    }));
    setCart(items);
    setSummary({
      totalItems: data?.totalItems ?? items.reduce((s, i) => s + i.qty, 0),
      totalAmount: data?.totalAmount ?? items.reduce((s, i) => s + (i.lineTotal ?? i.bulkPrice * i.qty), 0),
      totalRetailAmount: data?.totalRetailAmount ?? 0,
      totalSavings: data?.totalSavings ?? 0,
      validForCheckout: Boolean(data?.validForCheckout),
      issues: data?.issues || [],
    });
  }, []);

  const refreshCart = useCallback(async () => {
    const token = isSupabaseAuthenticated ? await getAuthToken() : null;
    if (!isSupabaseAuthenticated || !token) {
      try {
        const guest = JSON.parse(localStorage.getItem(GUEST_CART_KEY) || '[]');
        setCart(guest);
        setSummary({
          totalItems: guest.reduce((s, i) => s + i.qty, 0),
          totalAmount: guest.reduce((s, i) => s + (i.bulkPrice || i.unitPrice || 0) * i.qty, 0),
          totalRetailAmount: guest.reduce((s, i) => s + (i.unitPrice || 0) * i.qty, 0),
          totalSavings: 0,
          validForCheckout: false,
          issues: [],
        });
      } catch {
        setCart([]);
      }
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest('/cart');
      applyServerCart(data);
    } catch {
      // Keep current state on transient network error
    } finally {
      setLoading(false);
    }
  }, [isSupabaseAuthenticated, applyServerCart]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const persistLocal = (next) => {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
    setCart(next);
    setSummary({
      totalItems: next.reduce((s, i) => s + i.qty, 0),
      totalAmount: next.reduce((s, i) => s + (i.bulkPrice || i.unitPrice || 0) * i.qty, 0),
      totalRetailAmount: next.reduce((s, i) => s + (i.unitPrice || 0) * i.qty, 0),
      totalSavings: 0,
      validForCheckout: false,
      issues: [],
    });
  };

  const addToCart = async (product, qty = 1) => {
    if (isSupabaseAuthenticated && (await getAuthToken())) {
      const productId = product._id || product.id;
      const data = await apiRequest('/cart/items', {
        method: 'POST',
        body: { productId, quantity: qty },
      });
      applyServerCart(data);
      return data;
    }
    const existing = cart.find((i) => i.id === product.id);
    const next = existing
      ? cart.map((i) => (i.id === product.id ? { ...i, qty: i.qty + qty } : i))
      : [...cart, { ...product, qty }];
    persistLocal(next);
    return next;
  };

  const removeFromCart = async (productIdOrItemId) => {
    if (isSupabaseAuthenticated && (await getAuthToken())) {
      const target = cart.find((i) => i.itemId === productIdOrItemId || i.id === productIdOrItemId);
      const itemId = target?.itemId || productIdOrItemId;
      const data = await apiRequest(`/cart/items/${itemId}`, { method: 'DELETE' });
      applyServerCart(data);
      return data;
    }
    const next = cart.filter((i) => i.id !== productIdOrItemId);
    persistLocal(next);
    return next;
  };

  const updateQty = async (productIdOrItemId, qty) => {
    if (qty <= 0) return removeFromCart(productIdOrItemId);
    if (isSupabaseAuthenticated && (await getAuthToken())) {
      const target = cart.find((i) => i.itemId === productIdOrItemId || i.id === productIdOrItemId);
      const itemId = target?.itemId || productIdOrItemId;
      const data = await apiRequest(`/cart/items/${itemId}`, {
        method: 'PATCH',
        body: { quantity: qty },
      });
      applyServerCart(data);
      return data;
    }
    const next = cart.map((i) => (i.id === productIdOrItemId ? { ...i, qty } : i));
    persistLocal(next);
    return next;
  };

  const clearCart = async () => {
    if (isSupabaseAuthenticated && (await getAuthToken())) {
      const data = await apiRequest('/cart', { method: 'DELETE' });
      applyServerCart(data);
      return;
    }
    persistLocal([]);
  };

  const validateBeforeCheckout = async () => {
    return apiRequest('/cart/validate', { method: 'POST' });
  };

  const checkout = async ({ deliveryMode = 'individual', deliveryAddress = '' } = {}) => {
    if (!isSupabaseAuthenticated) {
      throw new Error('Sign in with a verified Supabase account to place a real order.');
    }
    const res = await apiRequest('/orders/checkout', {
      method: 'POST',
      body: { deliveryMode, deliveryAddress },
    });
    await refreshCart();
    return res;
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        addToCart,
        removeFromCart,
        updateQty,
        clearCart,
        refreshCart,
        validateBeforeCheckout,
        checkout,
        totalItems: summary.totalItems,
        totalAmount: summary.totalAmount,
        totalRetailAmount: summary.totalRetailAmount,
        totalSavings: summary.totalSavings,
        validForCheckout: summary.validForCheckout,
        issues: summary.issues,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
