import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { toLegacyProduct } from './productController.js';
import { computeUnitPriceForQty } from '../utils/pricing.js';

export async function presentCart(userId) {
  const cart = await Cart.findOne({ userId }).populate('items.productId').lean();
  const issues = [];
  const items = [];

  for (const entry of cart?.items || []) {
    if (!entry.productId) continue;
    const product = toLegacyProduct(entry.productId);
    const pricing = computeUnitPriceForQty(product, entry.quantity);
    const stockAvailable = product.availableStock ?? 0;
    const moq = Number(product.minimumOrderQuantity ?? 1);
    const isAvailable = product.isAvailable !== false && product.moderationStatus !== 'removed';

    if (!isAvailable) {
      issues.push({ itemId: entry._id.toString(), productId: product.id, reason: `${product.name} is currently unavailable` });
    } else if (entry.quantity > stockAvailable) {
      issues.push({
        itemId: entry._id.toString(),
        productId: product.id,
        reason: `Only ${stockAvailable} ${product.unit} available for ${product.name}`,
      });
    } else if (moq > 1 && entry.quantity < moq) {
      issues.push({
        itemId: entry._id.toString(),
        productId: product.id,
        reason: `Minimum order quantity for ${product.name} is ${moq} ${product.unit}`,
      });
    }

    const lineTotal = pricing.appliedUnitPrice * entry.quantity;
    const retailTotal = pricing.retailUnitPrice * entry.quantity;

    items.push({
      id: product.id,
      itemId: entry._id.toString(),
      productId: entry.productId._id.toString(),
      ...product,
      qty: entry.quantity,
      quantity: entry.quantity,
      appliedUnitPrice: pricing.appliedUnitPrice,
      tierLabel: pricing.tierLabel,
      meetsMoq: pricing.meetsMoq,
      lineTotal,
      retailTotal,
      lineSavings: Math.max(0, retailTotal - lineTotal),
    });
  }

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const totalRetailAmount = items.reduce((sum, item) => sum + item.retailTotal, 0);

  return {
    items,
    totalItems,
    totalAmount,
    totalRetailAmount,
    totalSavings: Math.max(0, totalRetailAmount - totalAmount),
    validForCheckout: items.length > 0 && issues.length === 0,
    issues,
  };
}

export async function getCart(req, res) {
  res.json({ success: true, message: 'Cart fetched successfully', data: await presentCart(req.user.id) });
}

export async function addItem(req, res) {
  const { productId, quantity } = req.body;
  const product = mongoose.isValidObjectId(productId)
    ? await Product.findById(productId)
    : await Product.findOne({ legacyId: productId });

  if (!product || !product.isAvailable || product.moderationStatus === 'removed') {
    return res.status(404).json({ success: false, message: 'Product not found or unavailable' });
  }
  if (Boolean(product.isDemo) !== Boolean(req.user.isDemo)) {
    return res.status(403).json({ success: false, message: 'Cross-environment product cannot be added to cart' });
  }

  let cart = await Cart.findOne({ userId: req.user.id });
  if (!cart) cart = new Cart({ userId: req.user.id, items: [] });

  const item = cart.items.find((entry) => entry.productId.equals(product._id));
  const nextQty = (item ? item.quantity : 0) + quantity;
  if (nextQty > product.availableStock) {
    return res.status(409).json({
      success: false,
      message: `Requested quantity (${nextQty}) exceeds available stock (${product.availableStock})`,
    });
  }

  if (item) item.quantity = nextQty;
  else cart.items.push({ productId: product._id, quantity });
  await cart.save();

  res.status(200).json({ success: true, message: 'Cart item added successfully', data: await presentCart(req.user.id) });
}

export async function updateItem(req, res) {
  const cart = await Cart.findOne({ userId: req.user.id });
  const item = cart?.items.id(req.params.id);
  if (!item) return res.status(404).json({ success: false, message: 'Cart item not found' });

  const product = await Product.findById(item.productId);
  if (!product || !product.isAvailable || product.moderationStatus === 'removed') {
    return res.status(409).json({ success: false, message: 'Product is no longer available' });
  }
  if (req.body.quantity > product.availableStock) {
    return res.status(409).json({
      success: false,
      message: `Only ${product.availableStock} units available in stock`,
    });
  }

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

export async function clearCart(req, res) {
  await Cart.findOneAndUpdate({ userId: req.user.id }, { $set: { items: [] } }, { upsert: true });
  res.json({ success: true, message: 'Cart cleared', data: await presentCart(req.user.id) });
}

export async function validateCart(req, res) {
  const summary = await presentCart(req.user.id);
  if (!summary.validForCheckout) {
    return res.status(409).json({
      success: false,
      message: summary.issues[0]?.reason || 'Cart cannot be checked out',
      data: summary,
    });
  }
  res.json({ success: true, message: 'Cart is valid for checkout', data: summary });
}
