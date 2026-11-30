import mongoose from 'mongoose';
import Enquiry from '../models/Enquiry.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { createNotification } from '../services/notificationService.js';
import { emitToUser, emitToUsers } from '../services/socketService.js';
import { CANONICAL_ROLES, normalizeRole } from '../config/permissions.js';

export async function createEnquiry(req, res) {
  const { productId, requestedQuantity, proposedPrice = null, message = '' } = req.body;
  if (!mongoose.isValidObjectId(productId)) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }

  const product = await Product.findOne({ _id: productId, ...demoFilterForUser(req.user) });
  if (!product || ['removed', 'rejected', 'changes_requested'].includes(product.moderationStatus)) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
  if (!product.isAvailable) {
    return res.status(400).json({ success: false, message: 'Product is currently unavailable' });
  }

  const qty = Number(requestedQuantity);
  if (qty < (product.minimumOrderQuantity || 1)) {
    return res.status(400).json({
      success: false,
      message: `Minimum order quantity is ${product.minimumOrderQuantity} ${product.unit || 'unit'}`,
    });
  }
  if (qty > product.availableStock) {
    return res.status(400).json({
      success: false,
      message: `Requested quantity exceeds available stock (${product.availableStock})`,
    });
  }
  if (!product.supplierUserId) {
    return res.status(400).json({ success: false, message: 'Product producer is not linked to an account' });
  }
  if (product.supplierUserId.equals(req.user._id)) {
    return res.status(400).json({ success: false, message: 'Cannot send an enquiry for your own product' });
  }

  const enquiry = await Enquiry.create({
    buyerId: req.user._id,
    producerId: product.supplierUserId,
    productId: product._id,
    productName: product.name,
    requestedQuantity: qty,
    unit: product.unit || 'unit',
    proposedPrice: proposedPrice !== null && proposedPrice !== undefined ? Number(proposedPrice) : null,
    message: String(message || '').trim(),
    status: 'pending',
    isDemo: Boolean(req.user.isDemo),
  });

  await createNotification({
    userId: product.supplierUserId,
    type: 'enquiry_created',
    title: `New enquiry for ${product.name}`,
    message: `${req.user.name} requested ${qty} ${product.unit || 'unit'} of ${product.name}.`,
    metadata: { entityType: 'enquiry', entityId: enquiry._id.toString(), link: '/dashboard/supplier/orders' },
    isDemo: enquiry.isDemo,
  });

  emitToUser(product.supplierUserId, 'enquiry.created', {
    id: enquiry._id.toString(),
    productName: enquiry.productName,
    requestedQuantity: enquiry.requestedQuantity,
    status: enquiry.status,
  });

  res.status(201).json({
    success: true,
    message: 'Enquiry submitted successfully',
    data: { ...enquiry.toObject(), id: enquiry._id.toString() },
  });
}

export async function listSentEnquiries(req, res) {
  const query = { buyerId: req.user._id, ...demoFilterForUser(req.user) };
  if (req.query.status && req.query.status !== 'all') query.status = req.query.status;

  const enquiries = await Enquiry.find(query)
    .populate('producerId', 'name company village district state')
    .populate('productId', 'name price wholesalePrice unit availableStock')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    message: 'Sent enquiries fetched',
    data: enquiries.map((e) => ({ ...e, id: e._id.toString() })),
  });
}

export async function listReceivedEnquiries(req, res) {
  const query = { producerId: req.user._id, ...demoFilterForUser(req.user) };
  if (req.query.status && req.query.status !== 'all') query.status = req.query.status;

  const enquiries = await Enquiry.find(query)
    .populate('buyerId', 'name shopName village district state')
    .populate('productId', 'name price wholesalePrice unit availableStock')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    message: 'Received enquiries fetched',
    data: enquiries.map((e) => ({ ...e, id: e._id.toString() })),
  });
}

export async function respondToEnquiry(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Enquiry not found' });
  }
  const enquiry = await Enquiry.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found' });

  const isAdmin = [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN].includes(normalizeRole(req.user.role));
  if (!isAdmin && !enquiry.producerId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'You can only respond to your own enquiries' });
  }
  if (!['pending', 'revised'].includes(enquiry.status)) {
    return res.status(409).json({ success: false, message: `Cannot respond to enquiry in ${enquiry.status} status` });
  }

  const { action, revisedPrice, revisedQuantity, note = '' } = req.body;
  enquiry.producerResponse = {
    action,
    ...(revisedPrice !== undefined ? { revisedPrice: Number(revisedPrice) } : {}),
    ...(revisedQuantity !== undefined ? { revisedQuantity: Number(revisedQuantity) } : {}),
    note: String(note || '').trim(),
    respondedAt: new Date(),
  };

  if (action === 'accept') enquiry.status = 'accepted';
  else if (action === 'reject') enquiry.status = 'rejected';
  else if (action === 'revise') enquiry.status = 'revised';

  await enquiry.save();

  await createNotification({
    userId: enquiry.buyerId,
    type: 'enquiry_responded',
    title: `Enquiry ${enquiry.status}: ${enquiry.productName}`,
    message: note
      ? `Producer responded (${enquiry.status}): ${note}`
      : `Producer marked your enquiry for ${enquiry.productName} as ${enquiry.status}.`,
    metadata: { entityType: 'enquiry', entityId: enquiry._id.toString(), link: '/dashboard/shopkeeper/tracking' },
    isDemo: enquiry.isDemo,
  });

  emitToUser(enquiry.buyerId, 'enquiry.responded', {
    id: enquiry._id.toString(),
    productName: enquiry.productName,
    status: enquiry.status,
  });

  res.json({
    success: true,
    message: `Enquiry ${enquiry.status}`,
    data: { ...enquiry.toObject(), id: enquiry._id.toString() },
  });
}

export async function confirmEnquiryToOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Enquiry not found' });
  }
  const enquiry = await Enquiry.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found' });

  const isAdmin = [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN].includes(normalizeRole(req.user.role));
  if (!isAdmin && !enquiry.buyerId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'Only the enquiry buyer can confirm terms into an order' });
  }
  if (!['accepted', 'revised'].includes(enquiry.status)) {
    return res.status(409).json({ success: false, message: `Enquiry must be accepted or revised before confirmation (current: ${enquiry.status})` });
  }

  const finalQuantity = Number(enquiry.producerResponse?.revisedQuantity || enquiry.requestedQuantity);
  const product = await Product.findOneAndUpdate(
    {
      _id: enquiry.productId,
      availableStock: { $gte: finalQuantity },
      moderationStatus: { $nin: ['removed', 'rejected'] },
    },
    { $inc: { availableStock: -finalQuantity } },
    { new: true },
  );

  if (!product) {
    return res.status(409).json({ success: false, message: 'Insufficient product stock to confirm this enquiry' });
  }

  if (product.availableStock <= 0) {
    product.availabilityStatus = 'out_of_stock';
    product.isAvailable = false;
    await product.save();
  } else if (product.availableStock <= product.lowStockThreshold) {
    product.availabilityStatus = 'low_stock';
    await product.save();
  }

  const finalUnitPrice = Number(
    enquiry.producerResponse?.revisedPrice ?? enquiry.proposedPrice ?? product.wholesalePrice ?? product.price,
  );
  const lineTotal = finalUnitPrice * finalQuantity;
  const orderNumber = `ORD-ENQ-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

  const order = await Order.create({
    orderNumber,
    orderType: 'individual',
    shopkeeperId: enquiry.buyerId,
    shopkeeperName: req.user.name,
    shopName: req.user.shopName || req.user.businessProfile?.shopName || '',
    village: req.user.village || '',
    district: req.user.district || '',
    state: req.user.state || '',
    deliveryAddress: req.body.deliveryAddress || req.user.address || '',
    supplierId: enquiry.producerId.toString(),
    supplierUserId: enquiry.producerId,
    supplierName: product.supplier || '',
    enquiryId: enquiry._id,
    items: [
      {
        productId: product._id,
        productName: product.name,
        productVariant: product.variant || '',
        unit: product.unit || enquiry.unit || 'unit',
        quantity: finalQuantity,
        fulfilledQuantity: 0,
        retailUnitPrice: product.price,
        unitPrice: finalUnitPrice,
        lineTotal,
        savings: Math.max(0, (product.price - finalUnitPrice) * finalQuantity),
      },
    ],
    subtotalAmount: lineTotal,
    deliveryCharge: 0,
    totalAmount: lineTotal,
    totalSavings: Math.max(0, (product.price - finalUnitPrice) * finalQuantity),
    deliveryMode: req.body.deliveryMode === 'collection_point' ? 'collection_point' : 'individual',
    status: 'confirmed',
    statusHistory: [
      {
        status: 'confirmed',
        note: 'Order created from confirmed enquiry terms',
        updatedBy: req.user._id,
      },
    ],
    isDemo: enquiry.isDemo,
  });

  enquiry.status = 'confirmed';
  enquiry.orderId = order._id;
  await enquiry.save();

  await createNotification({
    userId: enquiry.producerId,
    type: 'enquiry_confirmed',
    title: `Order confirmed: ${order.orderNumber}`,
    message: `${req.user.name} confirmed terms for ${finalQuantity} ${enquiry.unit} of ${enquiry.productName}.`,
    metadata: { entityType: 'order', entityId: order._id.toString(), link: '/dashboard/supplier/orders' },
    isDemo: enquiry.isDemo,
  });

  emitToUsers([enquiry.buyerId, enquiry.producerId], 'order.created', {
    id: order._id.toString(),
    orderNumber: order.orderNumber,
    status: order.status,
  });

  res.status(201).json({
    success: true,
    message: 'Enquiry confirmed and order created',
    data: {
      enquiry: { ...enquiry.toObject(), id: enquiry._id.toString() },
      order: { ...order.toObject(), id: order._id.toString() },
    },
  });
}

export async function cancelEnquiry(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Enquiry not found' });
  }
  const enquiry = await Enquiry.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found' });

  const isAdmin = [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN].includes(normalizeRole(req.user.role));
  if (!isAdmin && !enquiry.buyerId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'You can only cancel your own enquiries' });
  }
  if (!['pending', 'revised'].includes(enquiry.status)) {
    return res.status(409).json({ success: false, message: `Cannot cancel enquiry in ${enquiry.status} status` });
  }

  enquiry.status = 'cancelled';
  await enquiry.save();

  res.json({
    success: true,
    message: 'Enquiry cancelled',
    data: { ...enquiry.toObject(), id: enquiry._id.toString() },
  });
}

