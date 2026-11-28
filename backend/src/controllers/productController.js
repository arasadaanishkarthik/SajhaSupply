import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { storageService } from '../services/storageService.js';
import { createNotification } from '../services/notificationService.js';
import { isPartnerVerified } from '../utils/userStatus.js';

export function toLegacyProduct(p) {
  const obj = p.toObject ? p.toObject() : p;
  return {
    ...obj,
    id: obj._id.toString(),
    legacyKey: obj.legacyId || obj._id.toString(),
    unitPrice: obj.price,
    bulkPrice: obj.wholesalePrice,
    minBulkQty: obj.minimumOrderQuantity,
    stock: obj.availableStock,
    lowStock: (obj.availableStock ?? 0) <= (obj.lowStockThreshold ?? 50),
  };
}

async function findProductByParam(idParam) {
  return mongoose.isValidObjectId(idParam)
    ? Product.findById(idParam)
    : Product.findOne({ legacyId: idParam });
}

export async function listProducts(req, res) {
  const { category, search, sort, village, supplierId, inStock, lowStock, mine } = req.query;
  const query = {
    ...demoFilterForUser(req.user),
    moderationStatus: { $ne: 'removed' },
  };

  if (req.user?.role === 'supplier' && mine === 'true') {
    if (!isPartnerVerified(req.user)) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_NOT_VERIFIED',
        message: 'Your supplier account is awaiting admin verification.',
      });
    }
    query.$or = [
      { supplierUserId: req.user._id },
      { supplierId: req.user._id.toString() },
    ];
  } else if (req.user?.role !== 'admin') {
    query.isAvailable = true;
  }

  if (category && category !== 'all') query.categoryId = category;
  if (supplierId) {
    query.$or = [
      { supplierId },
      ...(mongoose.isValidObjectId(supplierId) ? [{ supplierUserId: supplierId }] : []),
    ];
  }
  if (village) {
    const regex = new RegExp(village.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$and = query.$and || [];
    query.$and.push({
      $or: [{ location: regex }, { serviceVillages: regex }],
    });
  }
  if (inStock === 'true') query.availableStock = { $gt: 0 };
  if (lowStock === 'true') query.$expr = { $lte: ['$availableStock', '$lowStockThreshold'] };
  if (search) query.$text = { $search: search };

  const sortMap = {
    'price-asc': { wholesalePrice: 1 },
    'price-desc': { wholesalePrice: -1 },
    rating: { rating: -1 },
    newest: { createdAt: -1 },
  };

  const products = await Product.find(query).sort(sortMap[sort] || { name: 1 }).lean();
  res.json({ success: true, message: 'Products fetched successfully', data: products.map(toLegacyProduct) });
}

export async function getProduct(req, res) {
  const product = await findProductByParam(req.params.id);
  if (!product || product.moderationStatus === 'removed') {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
  if (Boolean(product.isDemo) !== Boolean(req.user?.isDemo)) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
  res.json({ success: true, message: 'Product fetched successfully', data: toLegacyProduct(product) });
}

export async function createProduct(req, res) {
  const {
    name,
    description = '',
    category,
    categoryId = '',
    variant = '',
    image = '',
    price,
    wholesalePrice,
    minimumOrderQuantity = 1,
    bulkTiers = [],
    availableStock = 0,
    lowStockThreshold = 50,
    isAvailable = true,
    location = '',
    serviceVillages = [],
    unit = 'unit',
    tags = [],
  } = req.body;

  const computedCategoryId = categoryId || category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const product = await Product.create({
    name,
    description,
    category,
    categoryId: computedCategoryId,
    variant,
    image,
    images: image ? [image] : [],
    price: Number(price),
    wholesalePrice: Number(wholesalePrice),
    minimumOrderQuantity: Number(minimumOrderQuantity),
    bulkTiers: Array.isArray(bulkTiers) ? bulkTiers : [],
    availableStock: Number(availableStock),
    lowStockThreshold: Number(lowStockThreshold),
    isAvailable: Boolean(isAvailable),
    supplier: req.user.company || req.user.name,
    supplierId: req.user._id.toString(),
    supplierUserId: req.user._id,
    location: location || req.user.location || req.user.village || '',
    serviceVillages: Array.isArray(serviceVillages) ? serviceVillages : [],
    unit,
    tags: Array.isArray(tags) ? tags : [],
    isDemo: Boolean(req.user.isDemo),
  });

  res.status(201).json({ success: true, message: 'Product created successfully', data: toLegacyProduct(product) });
}

export async function updateProduct(req, res) {
  const product = await findProductByParam(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  const isOwner = product.supplierUserId?.equals(req.user._id) || product.supplierId === req.user._id.toString();
  if (req.user.role !== 'admin' && !isOwner) {
    return res.status(403).json({ success: false, message: 'You can only update your own products' });
  }
  if (Boolean(product.isDemo) !== Boolean(req.user.isDemo)) {
    return res.status(403).json({ success: false, message: 'Cross-environment product modification is forbidden' });
  }

  const prevPrice = product.price;
  const prevWholesale = product.wholesalePrice;
  const fields = [
    'name', 'description', 'category', 'categoryId', 'variant', 'image',
    'price', 'wholesalePrice', 'minimumOrderQuantity', 'bulkTiers',
    'availableStock', 'lowStockThreshold', 'isAvailable', 'location',
    'serviceVillages', 'unit', 'tags',
  ];
  for (const key of fields) {
    if (req.body[key] !== undefined) product[key] = req.body[key];
  }
  if (req.body.image) {
    product.images = [req.body.image, ...(product.images || []).filter((img) => img !== req.body.image)];
  }
  await product.save();

  if (
    (req.body.price !== undefined && Number(req.body.price) !== prevPrice) ||
    (req.body.wholesalePrice !== undefined && Number(req.body.wholesalePrice) !== prevWholesale)
  ) {
    if (product.supplierUserId) {
      await createNotification({
        userId: product.supplierUserId,
        type: 'price_change',
        title: `Price updated: ${product.name}`,
        message: `Wholesale price is now ₹${product.wholesalePrice} (Retail ₹${product.price}).`,
        metadata: { entityType: 'product', entityId: product._id.toString(), link: '/dashboard/supplier/pricing' },
        isDemo: product.isDemo,
      });
    }
  }

  if (product.availableStock <= product.lowStockThreshold && product.supplierUserId) {
    await createNotification({
      userId: product.supplierUserId,
      type: 'stock_alert',
      title: `Low stock alert: ${product.name}`,
      message: `Remaining stock (${product.availableStock} ${product.unit}) is at or below threshold (${product.lowStockThreshold}).`,
      metadata: { entityType: 'product', entityId: product._id.toString(), link: '/dashboard/supplier/inventory' },
      isDemo: product.isDemo,
    });
  }

  res.json({ success: true, message: 'Product updated successfully', data: toLegacyProduct(product) });
}

export async function deleteProduct(req, res) {
  const product = await findProductByParam(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  const isOwner = product.supplierUserId?.equals(req.user._id) || product.supplierId === req.user._id.toString();
  if (req.user.role !== 'admin' && !isOwner) {
    return res.status(403).json({ success: false, message: 'You can only delete your own products' });
  }
  if (Boolean(product.isDemo) !== Boolean(req.user.isDemo)) {
    return res.status(403).json({ success: false, message: 'Cross-environment deletion is forbidden' });
  }

  if (product.image?.startsWith('/uploads/')) {
    await storageService.deleteByUrl(product.image);
  }
  await product.deleteOne();
  res.json({ success: true, message: 'Product deleted successfully', data: null });
}

export async function uploadProductImage(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image file provided' });
  }

  if (req.body.productId) {
    const product = await findProductByParam(req.body.productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    const isOwner = product.supplierUserId?.equals(req.user._id) || product.supplierId === req.user._id.toString();
    if (req.user.role !== 'admin' && !isOwner) {
      return res.status(403).json({ success: false, message: 'You do not own this product' });
    }
    const saved = await storageService.saveUploadedFile(req.file, 'products');
    if (product.image?.startsWith('/uploads/')) await storageService.deleteByUrl(product.image);
    product.image = saved.url;
    product.images = [saved.url, ...(product.images || [])];
    await product.save();
    return res.status(201).json({ success: true, message: 'Product image uploaded', data: { ...saved, product: toLegacyProduct(product) } });
  }

  const saved = await storageService.saveUploadedFile(req.file, 'products');
  return res.status(201).json({ success: true, message: 'Image uploaded successfully', data: saved });
}

export async function listSupplierProfiles(req, res) {
  const filter = {
    role: 'supplier',
    isSuspended: false,
    ...demoFilterForUser(req.user),
  };
  const suppliers = await User.find(filter)
    .select('name email phone village district state company location supplierDescription minOrderValue deliveryDays rating verificationStatus isDemo')
    .lean();

  const productCounts = await Product.aggregate([
    { $match: { ...demoFilterForUser(req.user), moderationStatus: { $ne: 'removed' } } },
    { $group: { _id: '$supplierUserId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(productCounts.filter((c) => c._id).map((c) => [c._id.toString(), c.count]));

  res.json({
    success: true,
    message: 'Suppliers fetched successfully',
    data: suppliers.map((s) => ({
      id: s._id.toString(),
      name: s.company || s.name,
      contact: s.name,
      email: s.email,
      phone: s.phone,
      location: s.location || [s.village, s.district, s.state].filter(Boolean).join(', '),
      description: s.supplierDescription || '',
      minOrderValue: s.minOrderValue || 0,
      deliveryDays: s.deliveryDays || 3,
      rating: s.rating ?? 4.5,
      verified: s.verificationStatus === 'verified',
      totalProducts: countMap.get(s._id.toString()) || 0,
    })),
  });
}

export async function listProductReviews(req, res) {
  const product = await findProductByParam(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  const reviews = await Review.find({ productId: product._id }).sort({ createdAt: -1 }).lean();
  res.json({ success: true, message: 'Reviews fetched', data: reviews });
}

export async function upsertProductReview(req, res) {
  const product = await findProductByParam(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  if (Boolean(product.isDemo) !== Boolean(req.user.isDemo)) {
    return res.status(403).json({ success: false, message: 'Cannot review cross-environment products' });
  }

  const { rating, comment = '' } = req.body;
  const review = await Review.findOneAndUpdate(
    { productId: product._id, userId: req.user._id },
    {
      $set: {
        productId: product._id,
        supplierUserId: product.supplierUserId,
        userId: req.user._id,
        reviewerName: req.user.name,
        rating: Number(rating),
        comment,
        isDemo: Boolean(req.user.isDemo),
      },
    },
    { upsert: true, new: true },
  );

  const stats = await Review.aggregate([
    { $match: { productId: product._id } },
    { $group: { _id: '$productId', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  if (stats[0]) {
    product.rating = Number(stats[0].avgRating.toFixed(1));
    product.reviews = stats[0].count;
    await product.save();
  }

  if (product.supplierUserId) {
    const supStats = await Review.aggregate([
      { $match: { supplierUserId: product.supplierUserId } },
      { $group: { _id: '$supplierUserId', avgRating: { $avg: '$rating' } } },
    ]);
    if (supStats[0]) {
      await User.updateOne({ _id: product.supplierUserId }, { $set: { rating: Number(supStats[0].avgRating.toFixed(1)) } });
    }
  }

  res.status(201).json({ success: true, message: 'Review saved', data: review });
}
