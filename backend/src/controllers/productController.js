import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import GroupOrder from '../models/GroupOrder.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import PlatformSettings from '../models/PlatformSettings.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { storageService } from '../services/storageService.js';
import { createNotification } from '../services/notificationService.js';
import { emitMarketplace } from '../services/socketService.js';
import { isPartnerVerified } from '../utils/userStatus.js';
import { assertValidUploadedBuffer } from '../middleware/upload.js';
import { CANONICAL_ROLES, normalizeRole } from '../config/permissions.js';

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

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validatePricingInvariants({ price, wholesalePrice, bulkTiers }) {
  const retail = Number(price);
  const wholesale = Number(wholesalePrice);
  if (Number.isNaN(retail) || Number.isNaN(wholesale) || retail < 0 || wholesale < 0) {
    return 'Prices must be non-negative numbers';
  }
  if (wholesale > retail) {
    return 'Wholesale price cannot exceed retail unit price';
  }
  if (Array.isArray(bulkTiers)) {
    for (const tier of bulkTiers) {
      const tp = Number(tier?.price);
      const tq = Number(tier?.minQty);
      if (Number.isNaN(tp) || Number.isNaN(tq) || tq < 1 || tp < 0) {
        return 'Each bulk tier requires valid minQty >= 1 and price >= 0';
      }
      if (tp > retail) {
        return 'Bulk tier price cannot exceed retail unit price';
      }
    }
  }
  return null;
}

export async function listProducts(req, res) {
  const {
    category,
    search,
    sort,
    village,
    district,
    mandal,
    state,
    location,
    supplierId,
    inStock,
    lowStock,
    minQty,
    mine,
    minPrice,
    maxPrice,
    minRating,
    tags,
    page,
    limit,
    paginated,
  } = req.query;

  const isProducerMine = normalizeRole(req.user?.role) === CANONICAL_ROLES.PRODUCER && mine === 'true';
  const andClauses = [
    demoFilterForUser(req.user),
    isProducerMine
      ? { moderationStatus: { $ne: 'removed' } }
      : { moderationStatus: { $nin: ['removed', 'rejected', 'changes_requested'] } },
  ];

  if (isProducerMine) {
    if (!isPartnerVerified(req.user)) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_NOT_VERIFIED',
        message: 'Your supplier account is awaiting admin verification.',
      });
    }
    andClauses.push({
      $or: [
        { supplierUserId: req.user._id },
        { supplierId: req.user._id.toString() },
      ],
    });
  } else if (req.user?.role !== 'admin') {
    andClauses.push({ isAvailable: true });
  }

  if (category && category !== 'all') {
    const catRegex = new RegExp(`^${escapeRegex(category)}$`, 'i');
    andClauses.push({ $or: [{ categoryId: category }, { category: catRegex }] });
  }

  if (supplierId) {
    andClauses.push({
      $or: [
        { supplierId },
        ...(mongoose.isValidObjectId(supplierId) ? [{ supplierUserId: supplierId }] : []),
      ],
    });
  }

  if (village) {
    const regex = new RegExp(escapeRegex(village), 'i');
    andClauses.push({ $or: [{ location: regex }, { serviceVillages: regex }, { 'locationDetails.village': regex }] });
  }
  if (mandal) {
    const regex = new RegExp(escapeRegex(mandal), 'i');
    andClauses.push({ $or: [{ location: regex }, { 'locationDetails.mandal': regex }] });
  }
  if (district) {
    const regex = new RegExp(escapeRegex(district), 'i');
    andClauses.push({ $or: [{ location: regex }, { 'locationDetails.district': regex }] });
  }
  if (state) {
    const regex = new RegExp(escapeRegex(state), 'i');
    andClauses.push({ $or: [{ location: regex }, { 'locationDetails.state': regex }] });
  }
  if (location) {
    const regex = new RegExp(escapeRegex(location), 'i');
    andClauses.push({
      $or: [
        { location: regex },
        { serviceVillages: regex },
        { 'locationDetails.village': regex },
        { 'locationDetails.mandal': regex },
        { 'locationDetails.district': regex },
        { 'locationDetails.state': regex },
      ],
    });
  }

  if (inStock === 'true') andClauses.push({ availableStock: { $gt: 0 } });
  if (minQty !== undefined && minQty !== '') andClauses.push({ availableStock: { $gte: Number(minQty) } });
  if (lowStock === 'true') andClauses.push({ $expr: { $lte: ['$availableStock', '$lowStockThreshold'] } });

  if (minPrice !== undefined || maxPrice !== undefined) {
    const priceRange = {};
    if (minPrice !== undefined && minPrice !== '') priceRange.$gte = Number(minPrice);
    if (maxPrice !== undefined && maxPrice !== '') priceRange.$lte = Number(maxPrice);
    if (Object.keys(priceRange).length > 0) andClauses.push({ wholesalePrice: priceRange });
  }

  if (minRating !== undefined && minRating !== '') {
    andClauses.push({ rating: { $gte: Number(minRating) } });
  }

  if (tags) {
    const tagList = String(tags).split(',').map((t) => t.trim()).filter(Boolean);
    if (tagList.length > 0) andClauses.push({ tags: { $in: tagList } });
  }

  if (search && String(search).trim()) {
    const searchRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
    andClauses.push({
      $or: [
        { name: searchRegex },
        { description: searchRegex },
        { category: searchRegex },
        { supplier: searchRegex },
        { location: searchRegex },
        { variant: searchRegex },
      ],
    });
  }

  const query = andClauses.length === 1 ? andClauses[0] : { $and: andClauses };

  const sortMap = {
    'price-asc': { wholesalePrice: 1 },
    'price-desc': { wholesalePrice: -1 },
    rating: { rating: -1 },
    newest: { createdAt: -1 },
  };

  const parsedPage = Math.max(1, Number(page) || 1);
  const hasExplicitPagination = page !== undefined || limit !== undefined || paginated === 'true';
  const parsedLimit = hasExplicitPagination ? Math.min(100, Math.max(1, Number(limit) || 20)) : 500;
  const skip = hasExplicitPagination ? (parsedPage - 1) * parsedLimit : 0;

  const [products, total] = await Promise.all([
    Product.find(query).sort(sortMap[sort] || { name: 1 }).skip(skip).limit(parsedLimit).lean(),
    Product.countDocuments(query),
  ]);

  const items = products.map(toLegacyProduct);
  const meta = {
    page: parsedPage,
    limit: parsedLimit,
    total,
    totalPages: Math.max(1, Math.ceil(total / parsedLimit)),
  };

  res.json({
    success: true,
    message: 'Products fetched successfully',
    data: paginated === 'true' ? { items, ...meta } : items,
    meta,
  });
}

export async function getProduct(req, res) {
  const product = await findProductByParam(req.params.id);
  if (!product || product.moderationStatus === 'removed') {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
  if (Boolean(product.isDemo) !== Boolean(req.user?.isDemo)) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
  const isOwner = req.user && (product.supplierUserId?.equals(req.user._id) || product.supplierId === req.user._id.toString());
  if (!product.isAvailable && req.user?.role !== 'admin' && !isOwner) {
    return res.status(404).json({ success: false, message: 'Product is currently unavailable' });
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
    orderDeadline = null,
    deliveryAvailable = true,
    isAvailable = true,
    availabilityStatus,
    location = '',
    locationDetails,
    serviceVillages = [],
    unit = 'unit',
    tags = [],
  } = req.body;

  const pricingError = validatePricingInvariants({ price, wholesalePrice, bulkTiers });
  if (pricingError) {
    return res.status(400).json({ success: false, message: pricingError });
  }

  const settings = await PlatformSettings.findOne({ key: 'global' }).lean();
  const isStaff = [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN].includes(normalizeRole(req.user.role));
  const requiresReview = Boolean(settings?.requireProductModeration) && !isStaff;
  const stockNum = Number(availableStock);
  const lowThresholdNum = Number(lowStockThreshold);
  const computedAvailabilityStatus = availabilityStatus
    || (stockNum <= 0 ? 'out_of_stock' : stockNum <= lowThresholdNum ? 'low_stock' : 'in_stock');

  const categoryMap = {
    'rice & grains': 'rice-grains',
    'cooking oil': 'cooking-oil',
    pulses: 'pulses',
    'dairy products': 'dairy',
    dairy: 'dairy',
    beverages: 'beverages',
    snacks: 'snacks',
    'personal care': 'personal-care',
    'household essentials': 'household',
    household: 'household',
  };
  const computedCategoryId = categoryId || categoryMap[String(category || '').trim().toLowerCase()] || category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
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
    availableStock: stockNum,
    lowStockThreshold: lowThresholdNum,
    orderDeadline: orderDeadline ? new Date(orderDeadline) : null,
    deliveryAvailable: Boolean(deliveryAvailable),
    isAvailable: requiresReview ? false : Boolean(isAvailable),
    availabilityStatus: computedAvailabilityStatus,
    moderationStatus: requiresReview ? 'pending_review' : 'active',
    supplier: req.user.company || req.user.name,
    supplierId: req.user._id.toString(),
    supplierUserId: req.user._id,
    location: location || req.user.location || req.user.village || '',
    ...(locationDetails ? { locationDetails } : {}),
    serviceVillages: Array.isArray(serviceVillages) ? serviceVillages : [],
    unit,
    tags: Array.isArray(tags) ? tags : [],
    isDemo: Boolean(req.user.isDemo),
  });

  res.status(201).json({ success: true, message: 'Product created successfully', data: toLegacyProduct(product) });
}

export async function updateProductAvailability(req, res) {
  const product = await findProductByParam(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  const isOwner = product.supplierUserId?.equals(req.user._id) || product.supplierId === req.user._id.toString();
  const isStaff = [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN].includes(normalizeRole(req.user.role));
  if (!isStaff && !isOwner) {
    return res.status(403).json({ success: false, message: 'You can only update your own products' });
  }
  if (Boolean(product.isDemo) !== Boolean(req.user.isDemo)) {
    return res.status(403).json({ success: false, message: 'Cross-environment product modification is forbidden' });
  }

  if (req.body.availableStock !== undefined) {
    product.availableStock = Math.max(0, Number(req.body.availableStock));
  }
  if (req.body.availabilityStatus) {
    product.availabilityStatus = req.body.availabilityStatus;
    if (req.body.availabilityStatus === 'out_of_stock') {
      product.isAvailable = false;
    } else if (req.body.isAvailable === undefined) {
      product.isAvailable = true;
    }
  }
  if (req.body.isAvailable !== undefined) {
    product.isAvailable = Boolean(req.body.isAvailable);
    if (!product.isAvailable && !req.body.availabilityStatus) {
      product.availabilityStatus = 'out_of_stock';
    }
  }

  await product.save();
  emitMarketplace('product.updated', { id: product._id.toString(), availabilityStatus: product.availabilityStatus, isAvailable: product.isAvailable });
  res.json({ success: true, message: 'Product availability updated', data: toLegacyProduct(product) });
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

  const nextPrice = req.body.price !== undefined ? Number(req.body.price) : product.price;
  const nextWholesale = req.body.wholesalePrice !== undefined ? Number(req.body.wholesalePrice) : product.wholesalePrice;
  const nextTiers = req.body.bulkTiers !== undefined ? req.body.bulkTiers : product.bulkTiers;
  const pricingError = validatePricingInvariants({ price: nextPrice, wholesalePrice: nextWholesale, bulkTiers: nextTiers });
  if (pricingError) {
    return res.status(400).json({ success: false, message: pricingError });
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
  if (req.body.category && !req.body.categoryId) {
    product.categoryId = req.body.category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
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

  const [hasOrders, hasGroups] = await Promise.all([
    Order.exists({ 'items.productId': product._id }),
    GroupOrder.exists({ productId: product._id }),
  ]);

  if (hasOrders || hasGroups) {
    product.isAvailable = false;
    product.moderationStatus = 'removed';
    await product.save();
    return res.json({ success: true, message: 'Product archived (referenced by existing orders)', data: { archived: true } });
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
  assertValidUploadedBuffer(req.file);

  if (req.body.productId) {
    const product = await findProductByParam(req.body.productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    if (Boolean(product.isDemo) !== Boolean(req.user.isDemo)) {
      return res.status(403).json({ success: false, message: 'Cross-environment modification is forbidden' });
    }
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
    role: { $in: ['supplier', 'producer'] },
    isSuspended: false,
    verificationStatus: 'verified',
    ...demoFilterForUser(req.user),
  };
  const suppliers = await User.find(filter)
    .select('name email phone village district state company businessType location supplierDescription minOrderValue deliveryDays rating verificationStatus isDemo')
    .lean();

  const productCounts = await Product.aggregate([
    { $match: { ...demoFilterForUser(req.user), moderationStatus: { $ne: 'removed' }, isAvailable: true } },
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
      businessType: s.businessType || 'Wholesale Supplier',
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

export async function getProducerDetails(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Producer not found' });
  }
  const producer = await User.findOne({
    _id: req.params.id,
    role: { $in: ['supplier', 'producer'] },
    isSuspended: false,
    ...demoFilterForUser(req.user),
  })
    .select('name email phone village district state company businessType location supplierDescription minOrderValue deliveryDays rating verificationStatus isDemo')
    .lean();

  if (!producer) {
    return res.status(404).json({ success: false, message: 'Producer not found' });
  }

  const products = await Product.find({
    supplierUserId: producer._id,
    moderationStatus: { $nin: ['removed', 'rejected', 'changes_requested'] },
    isAvailable: true,
    ...demoFilterForUser(req.user),
  })
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    message: 'Producer details fetched',
    data: {
      producer: {
        id: producer._id.toString(),
        name: producer.company || producer.name,
        contact: producer.name,
        phone: producer.phone,
        businessType: producer.businessType || 'Producer',
        location: producer.location || [producer.village, producer.district, producer.state].filter(Boolean).join(', '),
        description: producer.supplierDescription || '',
        rating: producer.rating ?? 4.5,
        verificationStatus: producer.verificationStatus,
      },
      products: products.map(toLegacyProduct),
    },
  });
}

export async function listProductReviews(req, res) {
  const product = await findProductByParam(req.params.id);
  if (!product || Boolean(product.isDemo) !== Boolean(req.user?.isDemo)) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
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
