import { randomUUID } from 'node:crypto';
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
import { recordAudit } from '../services/auditService.js';

function makeCode(prefix) {
  return `${prefix}-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;
}

export async function expireOverdueGroupOrders() {
  const now = new Date();
  const overdue = await GroupOrder.find({
    status: { $in: ['active', 'target_achieved'] },
    deadline: { $lte: now },
  }).lean();

  if (!overdue.length) return 0;

  let expiredCount = 0;
  for (const grp of overdue) {
    const updated = await GroupOrder.findOneAndUpdate(
      { _id: grp._id, status: { $in: ['active', 'target_achieved'] } },
      {
        $set: { status: 'expired' },
        $push: { statusHistory: { status: 'expired', note: 'Closing deadline passed' } },
      },
      { new: true },
    );
    if (!updated) continue;
    expiredCount += 1;

    const participants = await GroupParticipant.find({ groupOrderId: updated._id, status: 'joined' }).lean();
    if (participants.length) {
      await notifyMany(participants.map((p) => p.userId), {
        type: 'group_expired',
        title: `Collective deadline closed: ${updated.productName}`,
        message: `"${updated.title}" closed after reaching ${updated.currentQty}/${updated.targetQty} ${updated.unit}.`,
        metadata: { entityType: 'groupOrder', entityId: updated._id.toString(), link: '/dashboard/shopkeeper/group-orders' },
        isDemo: updated.isDemo,
      }).catch(() => {});
    }
  }
  return expiredCount;
}

function resolveGroupPrice(group, totalQty) {
  const thresholds = [...(group.minThresholds || [])].sort((a, b) => Number(b.qty) - Number(a.qty));
  const matched = thresholds.find((t) => totalQty >= Number(t.qty));
  if (matched) return Number(matched.price);
  if (totalQty >= group.targetQty) return Number(group.bulkPrice);
  return Number(group.bulkPrice);
}

async function syncGroupAggregates(groupId) {
  const fresh = await GroupOrder.findById(groupId);
  if (!fresh) return null;

  const activeParticipants = await GroupParticipant.find({
    groupOrderId: fresh._id,
    status: 'joined',
  }).lean();

  const totalQty = activeParticipants.reduce((sum, p) => sum + p.quantity, 0);
  const computedPrice = resolveGroupPrice(fresh, totalQty);
  const nextStatus =
    fresh.status === 'active' && totalQty >= fresh.targetQty
      ? 'target_achieved'
      : fresh.status === 'target_achieved' && totalQty < fresh.targetQty
      ? 'active'
      : fresh.status;

  const updated = await GroupOrder.findOneAndUpdate(
    { _id: fresh._id, status: { $in: ['active', 'target_achieved'] } },
    {
      $set: {
        currentQty: totalQty,
        bulkPrice: computedPrice,
        savingsPerUnit: Math.max(0, fresh.unitPrice - computedPrice),
        status: nextStatus,
      },
    },
    { new: true },
  );

  return { group: updated || fresh, participants: activeParticipants };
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

  const visibleParticipants = participants.filter((p) => p.status === 'joined' || p.status === 'converted');
  let myApprovalStatus = null;
  for (const p of visibleParticipants) {
    if (currentUserId && p.userId.toString() === currentUserId.toString()) {
      myApprovalStatus = p.approvalStatus || 'pending';
    }
  }

  return {
    ...obj,
    id: obj._id.toString(),
    remainingQty: Math.max(0, obj.targetQty - obj.currentQty),
    effectiveBulkPrice: effectivePrice,
    savingsPerUnit,
    personalSavings: myContribution * savingsPerUnit,
    myContribution,
    myApprovalStatus,
    villages: [...villageMap.values()],
    participantCount: visibleParticipants.length,
    participants: visibleParticipants.map((p) => ({
      id: p._id?.toString(),
      userId: p.userId?.toString(),
      shopkeeperName: p.shopkeeperName,
      shopName: p.shopName,
      village: p.village,
      quantity: p.quantity,
      status: p.status,
      approvalStatus: p.approvalStatus || 'pending',
      orderId: p.orderId ? p.orderId.toString() : null,
    })),
  };
}

export async function listGroupOrders(req, res) {
  await expireOverdueGroupOrders();

  const { status, village, mine, supplierId, page, limit } = req.query;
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

  const hasPaging = page !== undefined || limit !== undefined;
  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = hasPaging ? Math.min(100, Math.max(1, Number(limit) || 20)) : 200;
  const skip = hasPaging ? (parsedPage - 1) * parsedLimit : 0;

  const [groups, total] = await Promise.all([
    GroupOrder.find(query).sort({ createdAt: -1 }).skip(skip).limit(parsedLimit).lean(),
    GroupOrder.countDocuments(query),
  ]);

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

  res.json({
    success: true,
    message: 'Group orders fetched',
    data: formatted,
    meta: { page: parsedPage, limit: parsedLimit, total, totalPages: Math.max(1, Math.ceil(total / parsedLimit)) },
  });
}

export async function getGroupOrder(req, res) {
  await expireOverdueGroupOrders();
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

  const synced = await syncGroupAggregates(group._id);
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
  await expireOverdueGroupOrders();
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
    await expireOverdueGroupOrders();
    return res.status(409).json({ success: false, message: 'This collective order deadline has passed' });
  }

  const product = await Product.findById(group.productId);
  if (!product || !product.isAvailable || product.moderationStatus === 'removed') {
    return res.status(409).json({ success: false, message: 'Product is no longer available' });
  }

  // Atomic reserve headroom check on GroupOrder.currentQty to prevent concurrent stock over-subscription
  const reservedGroup = await GroupOrder.findOneAndUpdate(
    {
      _id: group._id,
      status: { $in: ['active', 'target_achieved'] },
      deadline: { $gt: new Date() },
      currentQty: { $lte: product.availableStock - quantity },
    },
    { $inc: { currentQty: quantity } },
    { new: true },
  );

  if (!reservedGroup) {
    return res.status(409).json({
      success: false,
      message: `Combined demand exceeds supplier stock (${product.availableStock}) or group is no longer open`,
    });
  }

  const existing = await GroupParticipant.findOne({ groupOrderId: group._id, userId: req.user._id });
  if (existing && existing.status === 'joined') {
    await GroupParticipant.updateOne(
      { _id: existing._id },
      {
        $inc: { quantity },
        $set: {
          shopkeeperName: req.user.name,
          shopName: req.user.shopName || '',
          village: req.user.village || group.village,
          district: req.user.district || '',
        },
      },
    );
  } else {
    await GroupParticipant.findOneAndUpdate(
      { groupOrderId: group._id, userId: req.user._id },
      {
        $set: {
          shopkeeperName: req.user.name,
          shopName: req.user.shopName || '',
          village: req.user.village || group.village,
          district: req.user.district || '',
          quantity,
          status: 'joined',
          isDemo: Boolean(req.user.isDemo),
        },
      },
      { upsert: true, new: true },
    );
  }

  const wasTargetAchieved = group.status === 'target_achieved';
  const synced = await syncGroupAggregates(group._id);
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
  await expireOverdueGroupOrders();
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
  const synced = await syncGroupAggregates(group._id);

  res.json({
    success: true,
    message: 'Withdrawn from collective group order',
    data: formatGroupOrder(synced.group, synced.participants, req.user._id),
  });
}

export async function cancelGroupOrder(req, res) {
  await expireOverdueGroupOrders();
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
  await expireOverdueGroupOrders();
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

  if (action === 'reject') {
    const participants = await GroupParticipant.find({ groupOrderId: group._id, status: 'joined' });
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
    await recordAudit({
      actor: req.user,
      action: 'SUPPLIER_GROUP_ACTION',
      targetType: 'group_order',
      targetId: group._id,
      details: { action, note },
    });
    return res.json({ success: true, message: 'Group order rejected', data: formatGroupOrder(group, participants, req.user._id) });
  }

  if (action === 'processing') {
    const participants = await GroupParticipant.find({ groupOrderId: group._id, status: { $in: ['joined', 'converted'] } });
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
    await recordAudit({
      actor: req.user,
      action: 'SUPPLIER_GROUP_ACTION',
      targetType: 'group_order',
      targetId: group._id,
      details: { action, note },
    });
    return res.json({ success: true, message: 'Group order marked processing', data: formatGroupOrder(group, participants, req.user._id) });
  }

  if (action === 'accept') {
    // 1. Atomically acquire confirming lock FIRST so concurrent participants cannot join mid-conversion
    const prevStatus = group.status;
    const locked = await GroupOrder.findOneAndUpdate(
      { _id: group._id, status: { $in: ['active', 'target_achieved'] }, deadline: { $gt: new Date() } },
      { $set: { status: 'confirming' } },
      { new: true },
    );
    if (!locked) {
      return res.status(409).json({ success: false, message: 'Group order is expired, already confirmed, or being updated' });
    }

    const participants = await GroupParticipant.find({ groupOrderId: locked._id, status: 'joined' });
    const confirmedQty = participants.reduce((sum, p) => sum + p.quantity, 0);
    if (participants.length === 0 || confirmedQty <= 0) {
      await GroupOrder.updateOne({ _id: locked._id }, { $set: { status: prevStatus } });
      return res.status(409).json({ success: false, message: 'Cannot confirm an empty group order' });
    }

    const updatedProduct = await Product.findOneAndUpdate(
      { _id: locked.productId, availableStock: { $gte: confirmedQty } },
      { $inc: { availableStock: -confirmedQty } },
      { new: true },
    );
    if (!updatedProduct) {
      await GroupOrder.updateOne({ _id: locked._id }, { $set: { status: prevStatus } });
      return res.status(409).json({ success: false, message: 'Insufficient supplier stock to confirm this collective order' });
    }

    const lockedPrice = resolveGroupPrice(locked, confirmedQty);
    const createdOrderIds = [];
    const createdInvoiceIds = [];
    let createdDeliveryId = null;

    try {
      const supplierDoc = await User.findById(updatedProduct.supplierUserId || req.user._id).lean();
      const createdOrders = [];
      for (const part of participants) {
        const shopkeeper = await User.findById(part.userId).lean();
        const subtotal = lockedPrice * part.quantity;
        const savings = Math.max(0, (locked.unitPrice - lockedPrice) * part.quantity);
        const deliveryCharge = calculateDeliveryCharge(subtotal, locked.deliveryMode);
        const orderNumber = makeCode('ORD');
        const invoiceNo = makeCode('INV');

        const order = await Order.create({
          orderNumber,
          orderType: 'collective',
          shopkeeperId: part.userId,
          shopkeeperName: part.shopkeeperName,
          shopName: part.shopName,
          village: part.village,
          district: part.district,
          state: shopkeeper?.state || '',
          deliveryAddress: locked.collectionPointAddress || `${part.village} Village Hub`,
          supplierId: locked.supplierId,
          supplierUserId: updatedProduct.supplierUserId || req.user._id,
          supplierName: locked.supplierName,
          groupOrderId: locked._id,
          items: [{
            productId: updatedProduct._id,
            productName: updatedProduct.name,
            productVariant: updatedProduct.variant || '',
            unit: updatedProduct.unit || 'unit',
            quantity: part.quantity,
            fulfilledQuantity: 0,
            retailUnitPrice: locked.unitPrice,
            unitPrice: lockedPrice,
            lineTotal: subtotal,
            savings,
          }],
          subtotalAmount: subtotal,
          deliveryCharge,
          totalAmount: subtotal + deliveryCharge,
          totalSavings: savings,
          deliveryMode: locked.deliveryMode,
          status: 'accepted',
          paymentStatus: locked.isDemo ? 'demo' : 'pending',
          invoiceNo,
          statusHistory: [{ status: 'accepted', note: 'Confirmed via collective group order', updatedBy: req.user._id }],
          isDemo: locked.isDemo,
        });
        createdOrderIds.push(order._id);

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
            gstNumber: shopkeeper?.gstNumber || '',
          },
          sellerDetails: {
            name: supplierDoc?.name || locked.supplierName,
            company: supplierDoc?.company || locked.supplierName,
            location: supplierDoc?.location || updatedProduct.location || '',
            phone: supplierDoc?.phone || '',
            email: supplierDoc?.email || '',
            gstNumber: supplierDoc?.gstNumber || '',
          },
          items: order.items,
          subtotalAmount: subtotal,
          deliveryCharge,
          totalAmount: order.totalAmount,
          totalSavings: savings,
          isDemo: locked.isDemo,
        });
        createdInvoiceIds.push(invoice._id);

        order.invoiceId = invoice._id;
        await order.save();
        part.status = 'converted';
        part.orderId = order._id;
        await part.save();
        createdOrders.push(order);
      }

      const delivery = await Delivery.create({
        taskCode: makeCode('DEL'),
        orderId: createdOrders[0]?._id || null,
        orderIds: createdOrders.map((o) => o._id),
        groupOrderId: locked._id,
        deliveryMode: locked.deliveryMode,
        supplierUserId: updatedProduct.supplierUserId || req.user._id,
        shopkeeperId: createdOrders[0]?.shopkeeperId || null,
        productSummary: `${updatedProduct.name} (${updatedProduct.variant || updatedProduct.unit})`,
        totalUnits: confirmedQty,
        pickupLocation: supplierDoc?.location || updatedProduct.location || 'Supplier Depot',
        pickupAddress: supplierDoc?.address || supplierDoc?.location || 'Supplier Warehouse Hub',
        dropLocation: locked.deliveryMode === 'collection_point' ? `${locked.village} Common Collection Hub` : `${locked.village} Shops`,
        dropAddress: locked.collectionPointAddress || `${locked.village} Panchayat Collection Center`,
        village: locked.village,
        status: 'pending_assignment',
        timeline: [{ status: 'pending_assignment', label: 'Awaiting Delivery Partner', note: 'Collective order confirmed by supplier' }],
        isDemo: locked.isDemo,
      });
      createdDeliveryId = delivery._id;

      await Order.updateMany(
        { _id: { $in: createdOrders.map((o) => o._id) } },
        { $set: { deliveryId: delivery._id } },
      );

      const finalizedGroup = await GroupOrder.findOneAndUpdate(
        { _id: locked._id },
        {
          $set: {
            status: 'confirmed',
            currentQty: confirmedQty,
            lockedBulkPrice: lockedPrice,
            bulkPrice: lockedPrice,
            savingsPerUnit: Math.max(0, locked.unitPrice - lockedPrice),
          },
          $push: {
            statusHistory: { status: 'confirmed', note: note || 'Bulk price locked and confirmed by supplier', updatedBy: req.user._id },
          },
        },
        { new: true },
      );

      if (updatedProduct.availableStock <= updatedProduct.lowStockThreshold && updatedProduct.supplierUserId) {
        await createNotification({
          userId: updatedProduct.supplierUserId,
          type: 'stock_alert',
          title: `Low stock alert: ${updatedProduct.name}`,
          message: `Stock dropped to ${updatedProduct.availableStock} ${updatedProduct.unit} after confirming ${locked.title}.`,
          metadata: { entityType: 'product', entityId: updatedProduct._id.toString(), link: '/dashboard/supplier/inventory' },
          isDemo: locked.isDemo,
        });
      }

      await notifyMany(participants.map((p) => p.userId), {
        type: 'group_confirmed',
        title: `Group order confirmed: ${locked.productName}`,
        message: `Bulk price locked at ₹${lockedPrice}/${updatedProduct.unit}. Your order and invoice are ready!`,
        metadata: { entityType: 'groupOrder', entityId: locked._id.toString(), link: '/dashboard/shopkeeper/tracking' },
        isDemo: locked.isDemo,
      });

      await recordAudit({
        actor: req.user,
        action: 'SUPPLIER_GROUP_ACTION',
        targetType: 'group_order',
        targetId: locked._id,
        details: { action, lockedPrice, confirmedQty },
      });

      return res.json({
        success: true,
        message: 'Collective order confirmed, stock reserved, and invoices generated',
        data: formatGroupOrder(finalizedGroup, participants, req.user._id),
      });
    } catch (err) {
      await Product.updateOne({ _id: locked.productId }, { $inc: { availableStock: confirmedQty } }).catch(() => {});
      if (createdOrderIds.length) await Order.deleteMany({ _id: { $in: createdOrderIds } }).catch(() => {});
      if (createdInvoiceIds.length) await Invoice.deleteMany({ _id: { $in: createdInvoiceIds } }).catch(() => {});
      if (createdDeliveryId) await Delivery.deleteOne({ _id: createdDeliveryId }).catch(() => {});
      await GroupOrder.updateOne({ _id: locked._id }, { $set: { status: prevStatus } }).catch(() => {});
      throw err;
    }
  }

  return res.status(400).json({ success: false, message: 'Unsupported supplier action' });
}

export async function submitGroupQuotation(req, res) {
  const { finalPrice, confirmedStock, note = '' } = req.body;
  const group = await GroupOrder.findById(req.params.id);
  if (!group) return res.status(404).json({ success: false, message: 'Group order not found' });
  if (Boolean(group.isDemo) !== Boolean(req.user.isDemo)) {
    return res.status(403).json({ success: false, message: 'Cross-environment modification forbidden' });
  }
  const isOwner = !group.supplierUserId || group.supplierUserId.equals(req.user._id);
  if (req.user.role !== 'admin' && !isOwner) {
    return res.status(403).json({ success: false, message: 'You can only quote group orders for your products' });
  }
  if (!['active', 'target_achieved', 'quoted'].includes(group.status)) {
    return res.status(409).json({ success: false, message: 'Only open or target-achieved group orders can be quoted' });
  }
  if (new Date(group.deadline) <= new Date()) {
    return res.status(409).json({ success: false, message: 'Group order deadline has already passed' });
  }

  const participants = await GroupParticipant.find({ groupOrderId: group._id, status: 'joined' });
  const totalJoinedQty = participants.reduce((s, p) => s + p.quantity, 0);
  if (participants.length === 0 || totalJoinedQty <= 0) {
    return res.status(409).json({ success: false, message: 'No active participants to quote' });
  }

  const product = await Product.findById(group.productId);
  if (!product) return res.status(404).json({ success: false, message: 'Linked product not found' });

  const stockCap = confirmedStock !== undefined ? Number(confirmedStock) : product.availableStock;
  if (Number.isNaN(stockCap) || stockCap < totalJoinedQty || product.availableStock < totalJoinedQty) {
    return res.status(409).json({ success: false, message: 'Insufficient available stock for total collective demand' });
  }

  const quotedPrice = finalPrice !== undefined ? Number(finalPrice) : resolveGroupPrice(group, totalJoinedQty);
  if (Number.isNaN(quotedPrice) || quotedPrice < 0 || quotedPrice > group.unitPrice) {
    return res.status(400).json({ success: false, message: 'Quotation price must be between 0 and retail unit price' });
  }

  group.status = 'quoted';
  group.bulkPrice = quotedPrice;
  group.lockedBulkPrice = quotedPrice;
  group.savingsPerUnit = Math.max(0, group.unitPrice - quotedPrice);
  group.quotation = {
    unitPrice: quotedPrice,
    confirmedStock: stockCap,
    note,
    submittedAt: new Date(),
    submittedBy: req.user._id,
  };
  group.statusHistory.push({
    status: 'quoted',
    note: note || `Supplier submitted quotation at ₹${quotedPrice}/${group.unit}`,
    updatedBy: req.user._id,
  });
  await group.save();

  await GroupParticipant.updateMany(
    { groupOrderId: group._id, status: 'joined' },
    { $set: { approvalStatus: 'pending', approvedAt: null } },
  );

  await notifyMany(participants.map((p) => p.userId), {
    type: 'group_quoted',
    title: `Quotation ready: ${group.productName}`,
    message: `Supplier confirmed stock and quoted ₹${quotedPrice}/${group.unit}. Review & approve to place your order.`,
    metadata: { entityType: 'groupOrder', entityId: group._id.toString(), link: '/dashboard/shopkeeper/group-orders' },
    isDemo: group.isDemo,
  }).catch(() => {});

  await recordAudit({
    actor: req.user,
    action: 'SUPPLIER_GROUP_QUOTATION',
    targetType: 'group_order',
    targetId: group._id,
    details: { quotedPrice, confirmedStock: stockCap, totalJoinedQty },
  });

  const refreshedParticipants = await GroupParticipant.find({ groupOrderId: group._id, status: { $in: ['joined', 'converted'] } });
  return res.json({
    success: true,
    message: 'Quotation sent to participating shopkeepers for approval',
    data: formatGroupOrder(group, refreshedParticipants, req.user._id),
  });
}

export async function respondToGroupQuotation(req, res) {
  const { decision } = req.body;
  const group = await GroupOrder.findById(req.params.id);
  if (!group) return res.status(404).json({ success: false, message: 'Group order not found' });
  if (group.status !== 'quoted') {
    return res.status(409).json({ success: false, message: 'This collective order is not awaiting quotation approval' });
  }

  const part = await GroupParticipant.findOne({ groupOrderId: group._id, userId: req.user._id, status: 'joined' });
  if (!part) {
    return res.status(404).json({ success: false, message: 'Active participation not found for this quotation' });
  }

  if (decision === 'reject') {
    part.approvalStatus = 'rejected';
    part.status = 'withdrawn';
    await part.save();

    const remaining = await GroupParticipant.find({ groupOrderId: group._id, status: { $in: ['joined', 'converted'] } });
    const joinedLeft = remaining.filter((p) => p.status === 'joined');
    const convertedCount = remaining.filter((p) => p.status === 'converted').length;
    if (joinedLeft.length === 0 && convertedCount > 0) {
      group.status = 'confirmed';
      group.statusHistory.push({ status: 'confirmed', note: 'All remaining participants responded', updatedBy: req.user._id });
      await group.save();
    }
    return res.json({
      success: true,
      message: 'Quotation declined and participation withdrawn',
      data: formatGroupOrder(group, remaining, req.user._id),
    });
  }

  const product = await Product.findOneAndUpdate(
    { _id: group.productId, availableStock: { $gte: part.quantity } },
    { $inc: { availableStock: -part.quantity } },
    { new: true },
  );
  if (!product) {
    return res.status(409).json({ success: false, message: 'Insufficient product stock to confirm your order' });
  }

  const finalPrice = group.quotation?.unitPrice ?? group.lockedBulkPrice ?? group.bulkPrice;
  const subtotal = finalPrice * part.quantity;
  const savings = Math.max(0, (group.unitPrice - finalPrice) * part.quantity);
  const deliveryCharge = calculateDeliveryCharge(subtotal, group.deliveryMode);
  const orderNumber = makeCode('ORD');
  const invoiceNo = makeCode('INV');
  const shopkeeper = await User.findById(req.user._id).lean();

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
    supplierUserId: product.supplierUserId || group.supplierUserId,
    supplierName: group.supplierName,
    groupOrderId: group._id,
    items: [{
      productId: product._id,
      productName: product.name,
      productVariant: product.variant || '',
      unit: product.unit || 'unit',
      quantity: part.quantity,
      fulfilledQuantity: 0,
      retailUnitPrice: group.unitPrice,
      unitPrice: finalPrice,
      lineTotal: subtotal,
      savings,
    }],
    subtotalAmount: subtotal,
    deliveryCharge,
    totalAmount: subtotal + deliveryCharge,
    totalSavings: savings,
    deliveryMode: group.deliveryMode,
    paymentStatus: 'pending',
    status: 'accepted',
    invoiceNo,
    isDemo: group.isDemo,
    statusHistory: [{ status: 'accepted', note: `Shopkeeper approved collective quotation (${group.title})`, updatedBy: req.user._id }],
  });

  const invoice = await Invoice.create({
    invoiceNo,
    orderId: order._id,
    orderNumber,
    shopkeeperId: part.userId,
    supplierUserId: order.supplierUserId,
    buyerName: part.shopName || part.shopkeeperName,
    sellerName: group.supplierName || 'Verified Supplier',
    village: part.village,
    items: order.items.map((item) => ({
      productName: item.productName,
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
    subtotalAmount: subtotal,
    deliveryCharge,
    totalAmount: order.totalAmount,
    totalSavings: savings,
    paymentStatus: 'pending',
    isDemo: group.isDemo,
  });

  let delivery = await Delivery.findOne({ groupOrderId: group._id });
  if (!delivery) {
    const supplierDoc = await User.findById(order.supplierUserId).lean();
    delivery = await Delivery.create({
      taskCode: makeCode('DEL'),
      orderIds: [order._id],
      groupOrderId: group._id,
      supplierUserId: order.supplierUserId,
      deliveryMode: group.deliveryMode,
      productSummary: `${product.name}${product.variant ? ` (${product.variant})` : ''}`,
      totalUnits: part.quantity,
      pickupLocation: supplierDoc?.company || group.supplierName || 'Supplier Warehouse',
      pickupAddress: supplierDoc?.location || supplierDoc?.village || 'Supplier Depot',
      dropLocation: `${part.village} Village Hub`,
      dropAddress: group.collectionPointAddress || `${part.village}, ${part.district || ''}`.trim(),
      status: 'pending_assignment',
      vehicle: 'Tempo (1.5 Ton)',
      isDemo: group.isDemo,
      timeline: [{ status: 'pending_assignment', label: 'Awaiting Delivery Partner', time: new Date(), done: true }],
    });
  } else {
    delivery.orderIds.push(order._id);
    delivery.totalUnits += part.quantity;
    await delivery.save();
  }

  order.invoiceId = invoice._id;
  order.deliveryId = delivery._id;
  await order.save();

  part.status = 'converted';
  part.approvalStatus = 'approved';
  part.approvedAt = new Date();
  part.orderId = order._id;
  await part.save();

  const allParts = await GroupParticipant.find({ groupOrderId: group._id, status: { $in: ['joined', 'converted'] } });
  const pendingCount = allParts.filter((p) => p.status === 'joined').length;
  if (pendingCount === 0) {
    group.status = 'confirmed';
    group.statusHistory.push({ status: 'confirmed', note: 'All participants approved quotation; orders & delivery ready', updatedBy: req.user._id });
    await group.save();
  }

  await recordAudit({
    actor: req.user,
    action: 'SHOPKEEPER_APPROVE_QUOTATION',
    targetType: 'order',
    targetId: order._id,
    details: { groupOrderId: group._id.toString(), quantity: part.quantity, finalPrice },
  });

  return res.json({
    success: true,
    message: 'Quotation approved! Your individual order is confirmed and ready for dispatch.',
    data: { group: formatGroupOrder(group, allParts, req.user._id), order },
  });
}
