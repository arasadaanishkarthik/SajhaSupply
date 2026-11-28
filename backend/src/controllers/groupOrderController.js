import mongoose from 'mongoose';
import GroupOrder from '../models/GroupOrder.js';
import GroupParticipant from '../models/GroupParticipant.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Invoice from '../models/Invoice.js';
import Delivery from '../models/Delivery.js';
import User from '../models/User.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { calculateDeliveryCharge, computeUnitPriceForQty } from '../utils/pricing.js';
import { createNotification, notifyMany } from '../services/notificationService.js';
import { isPartnerVerified } from '../utils/userStatus.js';

function resolveGroupPrice(group, totalQty) {
  const thresholds = [...(group.minThresholds || [])].sort((a, b) => b.qty - a.qty);
  const matched = thresholds.find((t) => totalQty >= t.qty);
  if (matched) return Number(matched.price);
  if (totalQty >= group.targetQty) return Number(group.bulkPrice);
  return Number(group.bulkPrice);
}

async function syncGroupAggregates(group) {
  const activeParticipants = await GroupParticipant.find({
    groupOrderId: group._id,
    status: 'joined',
  }).lean();

  const totalQty = activeParticipants.reduce((sum, p) => sum + p.quantity, 0);
  const computedPrice = resolveGroupPrice(group, totalQty);
  const nextStatus =
    group.status === 'active' && totalQty >= group.targetQty
      ? 'target_achieved'
      : group.status === 'target_achieved' && totalQty < group.targetQty
      ? 'active'
      : group.status;

  const updated = await GroupOrder.findByIdAndUpdate(
    group._id,
    {
      $set: {
        currentQty: totalQty,
        bulkPrice: computedPrice,
        savingsPerUnit: Math.max(0, group.unitPrice - computedPrice),
        status: nextStatus,
      },
    },
    { new: true },
  );

  return { group: updated, participants: activeParticipants };
}

function formatGroupOrder(group, participants, currentUserId) {
  const obj = group.toObject ? group.toObject() : group;
  const villageMap = new Map();
  let myContribution = 0;

  for (const p of participants) {
    if (p.status !== 'joined' && p.status !== 'converted') continue;
    const key = p.village || 'Hub';
    const prev = villageMap.get(key) || { villageName: key, qty: 0, shopkeepers: 0 };
    prev.qty += p.quantity;
    prev.shopkeepers += 1;
    villageMap.set(key, prev);
    if (currentUserId && p.userId.toString() === currentUserId.toString()) {
      myContribution = p.quantity;
    }
  }

  const effectivePrice = obj.lockedBulkPrice ?? obj.bulkPrice;
  const savingsPerUnit = Math.max(0, obj.unitPrice - effectivePrice);

  return {
    ...obj,
    id: obj._id.toString(),
    remainingQty: Math.max(0, obj.targetQty - obj.currentQty),
    effectiveBulkPrice: effectivePrice,
    savingsPerUnit,
    personalSavings: myContribution * savingsPerUnit,
    myContribution,
    villages: [...villageMap.values()],
    participantCount: participants.filter((p) => p.status === 'joined' || p.status === 'converted').length,
  };
}

export async function listGroupOrders(req, res) {
  const { status, village, mine, supplierId } = req.query;
  const query = { ...demoFilterForUser(req.user) };
  if (status && status !== 'all') query.status = status;
  if (village) query.village = new RegExp(village.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (supplierId) {
    query.$or = [
      { supplierId },
      ...(mongoose.isValidObjectId(supplierId) ? [{ supplierUserId: supplierId }] : []),
    ];
  }
  if (req.user?.role === 'supplier' && mine === 'true') {
    if (!isPartnerVerified(req.user)) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_NOT_VERIFIED',
        message: 'Your supplier account is awaiting admin verification.',
      });
    }
    query.supplierUserId = req.user._id;
  }

  const groups = await GroupOrder.find(query).sort({ createdAt: -1 }).lean();
  const groupIds = groups.map((g) => g._id);
  const allParticipants = await GroupParticipant.find({ groupOrderId: { $in: groupIds } }).lean();
  const byGroup = new Map();
  for (const part of allParticipants) {
    const key = part.groupOrderId.toString();
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key).push(part);
  }

  let formatted = groups.map((g) => formatGroupOrder(g, byGroup.get(g._id.toString()) || [], req.user?._id));
  if (mine === 'true' && req.user?.role === 'shopkeeper') {
    formatted = formatted.filter((g) => g.myContribution > 0 || g.createdBy?.toString() === req.user._id.toString());
  }

  res.json({ success: true, message: 'Group orders fetched', data: formatted });
}

export async function getGroupOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Group order not found' });
  }
  const group = await GroupOrder.findById(req.params.id).lean();
  if (!group || Boolean(group.isDemo) !== Boolean(req.user?.isDemo)) {
    return res.status(404).json({ success: false, message: 'Group order not found' });
  }
  const participants = await GroupParticipant.find({ groupOrderId: group._id }).lean();
  res.json({
    success: true,
    message: 'Group order fetched',
    data: {
      ...formatGroupOrder(group, participants, req.user?._id),
      participants: participants.map((p) => ({
        id: p._id.toString(),
        shopkeeperName: p.shopkeeperName,
        shopName: p.shopName,
        village: p.village,
        quantity: p.quantity,
        status: p.status,
      })),
    },
  });
}

export async function createGroupOrder(req, res) {
  const { productId, title, description = '', targetQty, initialQty, deadline, deliveryMode = 'collection_point', collectionPointAddress = '' } = req.body;
  const product = mongoose.isValidObjectId(productId)
    ? await Product.findById(productId)
    : await Product.findOne({ legacyId: productId });

  if (!product || !product.isAvailable || product.moderationStatus === 'removed') {
    return res.status(404).json({ success: false, message: 'Selected product is unavailable' });
  }
  if (Boolean(product.isDemo) !== Boolean(req.user.isDemo)) {
    return res.status(403).json({ success: false, message: 'Cross-environment group creation is forbidden' });
  }

  const parsedDeadline = new Date(deadline);
  if (Number.isNaN(parsedDeadline.getTime()) || parsedDeadline <= new Date()) {
    return res.status(400).json({ success: false, message: 'Closing deadline must be in the future' });
  }

  const startQty = Number(initialQty);
  const goalQty = Number(targetQty);
  if (goalQty > product.availableStock) {
    return res.status(409).json({
      success: false,
      message: `Target quantity (${goalQty}) exceeds available supplier stock (${product.availableStock})`,
    });
  }

  const pricing = computeUnitPriceForQty(product, goalQty, { collectiveMode: true });
  const thresholds = (product.bulkTiers?.length ? product.bulkTiers : [
    { minQty: Math.max(1, Math.round(goalQty * 0.5)), price: Math.round((product.price + pricing.appliedUnitPrice) / 2), label: 'Bronze' },
    { minQty: goalQty, price: pricing.appliedUnitPrice, label: 'Gold' },
  ]).map((t) => ({ qty: t.minQty || t.qty, price: t.price, label: t.label || 'Tier' }));

  const village = req.user.village || 'Rampur';
  const group = await GroupOrder.create({
    title: title?.trim() || `${product.name} Collective Pool`,
    description,
    productId: product._id,
    productName: product.name,
    productVariant: product.variant || '',
    productImage: product.image || '',
    unit: product.unit || 'unit',
    supplierId: product.supplierId || '',
    supplierUserId: product.supplierUserId || null,
    supplierName: product.supplier || 'Verified Supplier',
    createdBy: req.user._id,
    village,
    district: req.user.district || '',
    state: req.user.state || '',
    deliveryMode,
    collectionPointAddress: collectionPointAddress || `${village} Village Collection Hub`,
    targetQty: goalQty,
    currentQty: startQty,
    unitPrice: product.price,
    bulkPrice: pricing.appliedUnitPrice,
    savingsPerUnit: Math.max(0, product.price - pricing.appliedUnitPrice),
    minThresholds: thresholds,
    deadline: parsedDeadline,
    status: startQty >= goalQty ? 'target_achieved' : 'active',
    statusHistory: [{ status: startQty >= goalQty ? 'target_achieved' : 'active', note: 'Collective pool created', updatedBy: req.user._id }],
    isDemo: Boolean(req.user.isDemo),
  });

  await GroupParticipant.create({
    groupOrderId: group._id,
    userId: req.user._id,
    shopkeeperName: req.user.name,
    shopName: req.user.shopName || '',
    village,
    district: req.user.district || '',
    quantity: startQty,
    status: 'joined',
    isDemo: Boolean(req.user.isDemo),
  });

  const synced = await syncGroupAggregates(group);
  if (product.supplierUserId) {
    await createNotification({
      userId: product.supplierUserId,
      type: 'group_progress',
      title: `New collective pool: ${product.name}`,
      message: `${req.user.name} started a collective order (${startQty}/${goalQty} ${product.unit}) in ${village}.`,
      metadata: { entityType: 'groupOrder', entityId: group._id.toString(), link: '/dashboard/supplier/bulk-requests' },
      isDemo: group.isDemo,
    });
  }

  res.status(201).json({
    success: true,
    message: 'Collective group order created',
    data: formatGroupOrder(synced.group, synced.participants, req.user._id),
  });
}

export async function joinGroupOrder(req, res) {
  const quantity = Number(req.body.quantity);
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Group order not found' });
  }

  const group = await GroupOrder.findOne({
    _id: req.params.id,
    ...demoFilterForUser(req.user),
  });
  if (!group) return res.status(404).json({ success: false, message: 'Group order not found' });

  if (!['active', 'target_achieved'].includes(group.status)) {
    return res.status(409).json({ success: false, message: `Cannot join a group in ${group.status} state` });
  }
  if (group.deadline <= new Date()) {
    group.status = 'expired';
    await group.save();
    return res.status(409).json({ success: false, message: 'This collective order deadline has passed' });
  }

  const product = await Product.findById(group.productId);
  if (!product || !product.isAvailable) {
    return res.status(409).json({ success: false, message: 'Product is no longer available' });
  }

  const existing = await GroupParticipant.findOne({ groupOrderId: group._id, userId: req.user._id });
  const previousQty = existing && existing.status === 'joined' ? existing.quantity : 0;
  const projectedTotal = group.currentQty - previousQty + quantity;
  if (projectedTotal > product.availableStock) {
    return res.status(409).json({
      success: false,
      message: `Combined demand (${projectedTotal}) exceeds supplier stock (${product.availableStock})`,
    });
  }

  await GroupParticipant.findOneAndUpdate(
    { groupOrderId: group._id, userId: req.user._id },
    {
      $set: {
        shopkeeperName: req.user.name,
        shopName: req.user.shopName || '',
        village: req.user.village || group.village,
        district: req.user.district || '',
        quantity: previousQty + quantity,
        status: 'joined',
        isDemo: Boolean(req.user.isDemo),
      },
    },
    { upsert: true, new: true },
  );

  const wasTargetAchieved = group.status === 'target_achieved';
  const synced = await syncGroupAggregates(group);
  const participantIds = synced.participants.map((p) => p.userId);

  if (!wasTargetAchieved && synced.group.status === 'target_achieved') {
    await notifyMany([...participantIds, group.supplierUserId], {
      type: 'group_target_achieved',
      title: `Target achieved: ${group.productName}`,
      message: `Collective pool reached ${synced.group.currentQty}/${synced.group.targetQty} ${group.unit}! Ready for supplier confirmation.`,
      metadata: { entityType: 'groupOrder', entityId: group._id.toString(), link: '/dashboard/shopkeeper/group-orders' },
      isDemo: group.isDemo,
    });
  } else {
    await createNotification({
      userId: group.createdBy,
      type: 'group_progress',
      title: `Group progress: ${group.productName}`,
      message: `${req.user.name} contributed ${quantity} ${group.unit}. Pool is now at ${synced.group.currentQty}/${synced.group.targetQty}.`,
      metadata: { entityType: 'groupOrder', entityId: group._id.toString(), link: '/dashboard/shopkeeper/group-orders' },
      isDemo: group.isDemo,
    });
  }

  res.json({
    success: true,
    message: 'Joined collective order successfully',
    data: formatGroupOrder(synced.group, synced.participants, req.user._id),
  });
}

export async function withdrawFromGroupOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Group order not found' });
  }
  const group = await GroupOrder.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!group) return res.status(404).json({ success: false, message: 'Group order not found' });

  if (group.status !== 'active' && group.status !== 'target_achieved') {
    return res.status(409).json({ success: false, message: 'Cannot withdraw after supplier confirmation or closure' });
  }
  if (group.deadline <= new Date()) {
    return res.status(409).json({ success: false, message: 'Cannot withdraw after the closing deadline' });
  }

  const participant = await GroupParticipant.findOne({
    groupOrderId: group._id,
    userId: req.user._id,
    status: 'joined',
  });
  if (!participant) {
    return res.status(404).json({ success: false, message: 'You are not an active participant in this group' });
  }

  participant.status = 'withdrawn';
  await participant.save();
  const synced = await syncGroupAggregates(group);

  res.json({
    success: true,
    message: 'Withdrawn from collective group order',
    data: formatGroupOrder(synced.group, synced.participants, req.user._id),
  });
}

export async function cancelGroupOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Group order not found' });
  }
  const group = await GroupOrder.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!group) return res.status(404).json({ success: false, message: 'Group order not found' });

  if (req.user.role !== 'admin' && !group.createdBy.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'Only the group creator or admin can cancel this group' });
  }
  if (!['active', 'target_achieved'].includes(group.status)) {
    return res.status(409).json({ success: false, message: 'Confirmed or closed group orders cannot be cancelled here' });
  }

  group.status = 'cancelled';
  group.statusHistory.push({ status: 'cancelled', note: req.body.reason || 'Cancelled by organizer', updatedBy: req.user._id });
  await group.save();

  const participants = await GroupParticipant.find({ groupOrderId: group._id, status: 'joined' }).lean();
  await notifyMany(participants.map((p) => p.userId), {
    type: 'group_cancelled',
    title: `Group cancelled: ${group.productName}`,
    message: `The collective order "${group.title}" was cancelled before confirmation.`,
    metadata: { entityType: 'groupOrder', entityId: group._id.toString(), link: '/dashboard/shopkeeper/group-orders' },
    isDemo: group.isDemo,
  });

  res.json({ success: true, message: 'Group order cancelled', data: formatGroupOrder(group, participants, req.user._id) });
}

export async function supplierGroupAction(req, res) {
  const { action, note = '' } = req.body;
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Group order not found' });
  }
  const group = await GroupOrder.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!group) return res.status(404).json({ success: false, message: 'Group order not found' });

  const isOwner = !group.supplierUserId || group.supplierUserId.equals(req.user._id);
  if (req.user.role !== 'admin' && !isOwner) {
    return res.status(403).json({ success: false, message: 'You can only manage group orders for your products' });
  }

  const participants = await GroupParticipant.find({ groupOrderId: group._id, status: 'joined' });

  if (action === 'reject') {
    if (!['active', 'target_achieved'].includes(group.status)) {
      return res.status(409).json({ success: false, message: 'Only open group orders can be rejected' });
    }
    group.status = 'rejected';
    group.statusHistory.push({ status: 'rejected', note: note || 'Declined by supplier', updatedBy: req.user._id });
    await group.save();

    await notifyMany(participants.map((p) => p.userId), {
      type: 'group_rejected',
      title: `Collective order declined: ${group.productName}`,
      message: note || `Supplier declined "${group.title}".`,
      metadata: { entityType: 'groupOrder', entityId: group._id.toString(), link: '/dashboard/shopkeeper/group-orders' },
      isDemo: group.isDemo,
    });
    return res.json({ success: true, message: 'Group order rejected', data: formatGroupOrder(group, participants, req.user._id) });
  }

  if (action === 'processing') {
    if (group.status !== 'confirmed') {
      return res.status(409).json({ success: false, message: 'Group order must be confirmed first' });
    }
    group.status = 'processing';
    group.statusHistory.push({ status: 'processing', note: note || 'Supplier packing collective lot', updatedBy: req.user._id });
    await group.save();
    await Order.updateMany({ groupOrderId: group._id, status: 'accepted' }, {
      $set: { status: 'processing' },
      $push: { statusHistory: { status: 'processing', note: 'Packing collective lot', updatedBy: req.user._id } },
    });
    return res.json({ success: true, message: 'Group order marked processing', data: formatGroupOrder(group, participants, req.user._id) });
  }

  if (action === 'accept') {
    if (!['active', 'target_achieved'].includes(group.status)) {
      return res.status(409).json({ success: false, message: `Group order is already ${group.status}` });
    }
    if (participants.length === 0 || group.currentQty <= 0) {
      return res.status(409).json({ success: false, message: 'Cannot confirm an empty group order' });
    }

    const updatedProduct = await Product.findOneAndUpdate(
      { _id: group.productId, availableStock: { $gte: group.currentQty } },
      { $inc: { availableStock: -group.currentQty } },
      { new: true },
    );
    if (!updatedProduct) {
      return res.status(409).json({ success: false, message: 'Insufficient supplier stock to confirm this collective order' });
    }

    const lockedPrice = resolveGroupPrice(group, group.currentQty);
    const lockUpdate = await GroupOrder.findOneAndUpdate(
      { _id: group._id, status: { $in: ['active', 'target_achieved'] } },
      {
        $set: {
          status: 'confirmed',
          lockedBulkPrice: lockedPrice,
          bulkPrice: lockedPrice,
          savingsPerUnit: Math.max(0, group.unitPrice - lockedPrice),
        },
        $push: {
          statusHistory: { status: 'confirmed', note: note || 'Bulk price locked and confirmed by supplier', updatedBy: req.user._id },
        },
      },
      { new: true },
    );

    if (!lockUpdate) {
      await Product.updateOne({ _id: group.productId }, { $inc: { availableStock: group.currentQty } });
      return res.status(409).json({ success: false, message: 'Group order state changed concurrently' });
    }

    const supplierDoc = await User.findById(updatedProduct.supplierUserId || req.user._id).lean();
    const createdOrders = [];
    for (const part of participants) {
      const shopkeeper = await User.findById(part.userId).lean();
      const subtotal = lockedPrice * part.quantity;
      const savings = Math.max(0, (group.unitPrice - lockedPrice) * part.quantity);
      const deliveryCharge = calculateDeliveryCharge(subtotal, group.deliveryMode);
      const orderNumber = `ORD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const invoiceNo = `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const order = await Order.create({
        orderNumber,
        orderType: 'collective',
        shopkeeperId: part.userId,
        shopkeeperName: part.shopkeeperName,
        shopName: part.shopName,
        village: part.village,
        district: part.district,
        state: shopkeeper?.state || '',
        deliveryAddress: group.collectionPointAddress || `${part.village} Village Hub`,
        supplierId: group.supplierId,
        supplierUserId: updatedProduct.supplierUserId || req.user._id,
        supplierName: group.supplierName,
        groupOrderId: group._id,
        items: [{
          productId: updatedProduct._id,
          productName: updatedProduct.name,
          productVariant: updatedProduct.variant || '',
          unit: updatedProduct.unit || 'unit',
          quantity: part.quantity,
          fulfilledQuantity: 0,
          retailUnitPrice: group.unitPrice,
          unitPrice: lockedPrice,
          lineTotal: subtotal,
          savings,
        }],
        subtotalAmount: subtotal,
        deliveryCharge,
        totalAmount: subtotal + deliveryCharge,
        totalSavings: savings,
        deliveryMode: group.deliveryMode,
        status: 'accepted',
        paymentStatus: group.isDemo ? 'demo' : 'pending',
        invoiceNo,
        statusHistory: [{ status: 'accepted', note: 'Confirmed via collective group order', updatedBy: req.user._id }],
        isDemo: group.isDemo,
      });

      const invoice = await Invoice.create({
        invoiceNo,
        orderId: order._id,
        shopkeeperId: part.userId,
        supplierUserId: updatedProduct.supplierUserId || req.user._id,
        orderType: 'collective',
        buyerDetails: {
          name: part.shopkeeperName,
          shopName: part.shopName,
          village: part.village,
          district: part.district,
          state: shopkeeper?.state || '',
          phone: shopkeeper?.phone || '',
          email: shopkeeper?.email || '',
        },
        sellerDetails: {
          name: supplierDoc?.name || group.supplierName,
          company: supplierDoc?.company || group.supplierName,
          location: supplierDoc?.location || updatedProduct.location || '',
          phone: supplierDoc?.phone || '',
          email: supplierDoc?.email || '',
        },
        items: order.items,
        subtotalAmount: subtotal,
        deliveryCharge,
        totalAmount: order.totalAmount,
        totalSavings: savings,
        isDemo: group.isDemo,
      });

      order.invoiceId = invoice._id;
      await order.save();
      part.status = 'converted';
      part.orderId = order._id;
      await part.save();
      createdOrders.push(order);
    }

    const delivery = await Delivery.create({
      taskCode: `DEL-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      orderId: createdOrders[0]?._id || null,
      orderIds: createdOrders.map((o) => o._id),
      groupOrderId: group._id,
      deliveryMode: group.deliveryMode,
      supplierUserId: updatedProduct.supplierUserId || req.user._id,
      shopkeeperId: createdOrders[0]?.shopkeeperId || null,
      productSummary: `${updatedProduct.name} (${updatedProduct.variant || updatedProduct.unit})`,
      totalUnits: group.currentQty,
      pickupLocation: supplierDoc?.location || updatedProduct.location || 'Supplier Depot',
      pickupAddress: supplierDoc?.location || 'Supplier Warehouse Hub',
      dropLocation: group.deliveryMode === 'collection_point' ? `${group.village} Common Collection Hub` : `${group.village} Shops`,
      dropAddress: group.collectionPointAddress || `${group.village} Panchayat Collection Center`,
      village: group.village,
      status: 'pending_assignment',
      timeline: [{ status: 'pending_assignment', label: 'Awaiting Delivery Partner', note: 'Collective order confirmed by supplier' }],
      isDemo: group.isDemo,
    });

    await Order.updateMany(
      { _id: { $in: createdOrders.map((o) => o._id) } },
      { $set: { deliveryId: delivery._id } },
    );

    if (updatedProduct.availableStock <= updatedProduct.lowStockThreshold && updatedProduct.supplierUserId) {
      await createNotification({
        userId: updatedProduct.supplierUserId,
        type: 'stock_alert',
        title: `Low stock alert: ${updatedProduct.name}`,
        message: `Stock dropped to ${updatedProduct.availableStock} ${updatedProduct.unit} after confirming ${group.title}.`,
        metadata: { entityType: 'product', entityId: updatedProduct._id.toString(), link: '/dashboard/supplier/inventory' },
        isDemo: group.isDemo,
      });
    }

    await notifyMany(participants.map((p) => p.userId), {
      type: 'group_confirmed',
      title: `Group order confirmed: ${group.productName}`,
      message: `Bulk price locked at ₹${lockedPrice}/${updatedProduct.unit}. Your order and invoice are ready!`,
      metadata: { entityType: 'groupOrder', entityId: group._id.toString(), link: '/dashboard/shopkeeper/tracking' },
      isDemo: group.isDemo,
    });

    return res.json({
      success: true,
      message: 'Collective order confirmed, stock reserved, and invoices generated',
      data: formatGroupOrder(lockUpdate, participants, req.user._id),
    });
  }

  return res.status(400).json({ success: false, message: 'Unsupported supplier action' });
}
