import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import mongoose from 'mongoose';
import { toLegacyProduct } from './productController.js';

async function presentCart(userId) {
  const cart = await Cart.findOne({ userId }).populate('items.productId').lean();
  const items = (cart?.items || []).filter((item) => item.productId).map((item) => {
    const product = toLegacyProduct(item.productId);
    return { id: product.id, itemId: item._id.toString(), productId: item.productId._id.toString(), ...product, qty: item.quantity, quantity: item.quantity, lineTotal: product.bulkPrice * item.quantity };
  });
  return { items, totalItems: items.reduce((sum, item) => sum + item.quantity, 0), totalAmount: items.reduce((sum, item) => sum + item.lineTotal, 0) };
}

export async function getCart(req, res) {
  res.json({ success: true, message: 'Cart fetched successfully', data: await presentCart(req.user.id) });
}

export async function addItem(req, res) {
  const { productId, quantity } = req.body;
  const product = mongoose.isValidObjectId(productId)
    ? await Product.findById(productId)
    : await Product.findOne({ legacyId: productId });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  let cart = await Cart.findOne({ userId: req.user.id });
  if (!cart) cart = new Cart({ userId: req.user.id, items: [] });
  const item = cart.items.find((entry) => entry.productId.equals(product._id));
  if (item) item.quantity += quantity;
  else cart.items.push({ productId: product._id, quantity });
  await cart.save();
  res.status(200).json({ success: true, message: 'Cart item added successfully', data: await presentCart(req.user.id) });
}

export async function updateItem(req, res) {
  const cart = await Cart.findOne({ userId: req.user.id });
  const item = cart?.items.id(req.params.id);
  if (!item) return res.status(404).json({ success: false, message: 'Cart item not found' });
  item.quantity = req.body.quantity;
  await cart.save();
  res.json({ success: true, message: 'Cart item updated successfully', data: await presentCart(req.user.id) });
}

export async function removeItem(req, res) {
  const cart = await Cart.findOne({ userId: req.user.id });
  if (!cart?.items.id(req.params.id)) return res.status(404).json({ success: false, message: 'Cart item not found' });
  cart.items.pull({ _id: req.params.id });
  await cart.save();
  res.json({ success: true, message: 'Cart item removed successfully', data: await presentCart(req.user.id) });
}
