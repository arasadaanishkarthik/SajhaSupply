import mongoose from 'mongoose';
import Product from '../models/Product.js';

export async function listProducts(req, res) {
  const { category, search, sort } = req.query;
  const query = {};
  if (category && category !== 'all') query.categoryId = category;
  if (search) query.$text = { $search: search };
  const sortMap = { 'price-asc': { wholesalePrice: 1 }, 'price-desc': { wholesalePrice: -1 }, rating: { rating: -1 } };
  const products = await Product.find(query).sort(sortMap[sort] || { name: 1 }).lean();
  res.json({ success: true, message: 'Products fetched successfully', data: products.map(toLegacyProduct) });
}

export async function getProduct(req, res) {
  const product = mongoose.isValidObjectId(req.params.id)
    ? await Product.findById(req.params.id).lean()
    : await Product.findOne({ legacyId: req.params.id }).lean();
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, message: 'Product fetched successfully', data: toLegacyProduct(product) });
}

export function toLegacyProduct(p) {
  return { ...p, id: p.legacyId || p._id.toString(), unitPrice: p.price, bulkPrice: p.wholesalePrice, minBulkQty: p.minimumOrderQuantity, stock: p.availableStock };
}
