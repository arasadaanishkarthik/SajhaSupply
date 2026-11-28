import { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { apiRequest } from '../lib/api';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { currentUser } = useAuth();
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sajha_cart') || '[]'); } catch { return []; }
  });

  useEffect(() => {
    if (!localStorage.getItem('sajha_token')) localStorage.setItem('sajha_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (!localStorage.getItem('sajha_token')) return;
    let active = true;
    apiRequest('/cart').then(data => {
      if (active) setCart(data.items.map(item => ({ ...item, qty: item.quantity })));
    }).catch(() => {});
    return () => { active = false; };
  }, [currentUser]);

  const addToCart = async (product, qty = 1) => {
    if (localStorage.getItem('sajha_token')) {
      try {
        const data = await apiRequest('/cart/items', { method: 'POST', body: { productId: product.id, quantity: qty } });
        setCart(data.items.map(item => ({ ...item, qty: item.quantity })));
        return;
      } catch (error) {
        if (error.status) throw error;
      }
    }
    setCart(prev => {
      const existing = prev.find(i => i.id === product.id);
      if (existing) {
        return prev.map(i => i.id === product.id ? { ...i, qty: i.qty + qty } : i);
      }
      return [...prev, { ...product, qty }];
    });
  };

  const removeFromCart = async (productId) => {
    const item = cart.find(i => i.id === productId || i.productId === productId);
    if (item?.itemId && localStorage.getItem('sajha_token')) {
      try {
        const data = await apiRequest(`/cart/items/${item.itemId}`, { method: 'DELETE' });
        setCart(data.items.map(entry => ({ ...entry, qty: entry.quantity })));
        return;
      } catch (error) { if (error.status) throw error; }
    }
    setCart(prev => prev.filter(i => i.id !== productId));
  };

  const updateQty = async (productId, qty) => {
    if (qty <= 0) { removeFromCart(productId); return; }
    const item = cart.find(i => i.id === productId || i.productId === productId);
    if (item?.itemId && localStorage.getItem('sajha_token')) {
      try {
        const data = await apiRequest(`/cart/items/${item.itemId}`, { method: 'PATCH', body: { quantity: qty } });
        setCart(data.items.map(entry => ({ ...entry, qty: entry.quantity })));
        return;
      } catch (error) { if (error.status) throw error; }
    }
    setCart(prev => prev.map(i => i.id === productId ? { ...i, qty } : i));
  };

  const clearCart = () => setCart([]);

  const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
  const totalAmount = cart.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);

  return (
    <CartContext.Provider value={{ cart, addToCart, removeFromCart, updateQty, clearCart, totalItems, totalAmount }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
