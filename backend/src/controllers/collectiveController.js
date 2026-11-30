import mongoose from 'mongoose';
import CollectiveRequest from '../models/CollectiveRequest.js';
import ProducerContribution from '../models/ProducerContribution.js';
import Product from '../models/Product.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { createNotification } from '../services/notificationService.js';
import { emitToUser, emitToUsers } from '../services/socketService.js';
import { CANONICAL_ROLES, normalizeRole } from '../config/permissions.js';

export async function createCollectiveRequest(req, res) {
  const {
    productName,
    categoryId = '',
    requiredQuantity,
    unit = 'kg',
    preferredPrice = 0,
    description = '',
    location = {},
    targetDate = null,
  } = req.body;

  const requestDoc = await CollectiveRequest.create({
    buyerId: req.user._id,
    productName: String(productName).trim(),
    categoryId: String(categoryId || '').trim(),
    requiredQuantity: Number(requiredQuantity),
    confirmedQuantity: 0,
    unit: String(unit || 'kg').trim(),
    preferredPrice: Number(preferredPrice || 0),
    description: String(description || '').trim(),
    location: {
      village: String(location.village || req.user.village || '').trim(),
      mandal: String(location.mandal || '').trim(),
      district: String(location.district || req.user.district || '').trim(),
      state: String(location.state || req.user.state || '').trim(),
    },
    targetDate: targetDate ? new Date(targetDate) : null,
    status: 'open',
    isDemo: Boolean(req.user.isDemo),
  });

  res.status(201).json({
    success: true,
    message: 'Collective requirement created',
    data: { ...requestDoc.toObject(), id: requestDoc._id.toString() },
  });
}

export async function listCollectiveRequests(req, res) {
  const query = { ...demoFilterForUser(req.user) };
  if (req.query.status && req.query.status !== 'all') query.status = req.query.status;
  if (req.query.mine === 'true' && req.user) query.buyerId = req.user._id;

  const requests = await CollectiveRequest.find(query)
    .populate('buyerId', 'name shopName village district state')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    message: 'Collective requests fetched',
    data: requests.map((r) => ({ ...r, id: r._id.toString() })),
  });
}

export async function getCollectiveRequest(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Collective request not found' });
  }
  const requestDoc = await CollectiveRequest.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) })
    .populate('buyerId', 'name shopName village district state')
    .lean();
  if (!requestDoc) return res.status(404).json({ success: false, message: 'Collective request not found' });

  const contributions = await ProducerContribution.find({ collectiveRequestId: requestDoc._id })
    .populate('producerId', 'name company village district state')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    message: 'Collective request fetched',
    data: {
      ...requestDoc,
      id: requestDoc._id.toString(),
      contributions: contributions.map((c) => ({ ...c, id: c._id.toString() })),
    },
  });
}

export async function submitContribution(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Collective request not found' });
  }
  const requestDoc = await CollectiveRequest.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!requestDoc) return res.status(404).json({ success: false, message: 'Collective request not found' });
  if (!['open', 'partially_committed'].includes(requestDoc.status)) {
    return res.status(409).json({ success: false, message: `Collective request is ${requestDoc.status} and not accepting offers` });
  }
  if (requestDoc.buyerId.equals(req.user._id)) {
    return res.status(400).json({ success: false, message: 'Buyer cannot contribute as a producer to their own request' });
  }

  const offeredQuantity = Number(req.body.offeredQuantity);
  const pricePerUnit = Number(req.body.pricePerUnit);
  const contribution = await ProducerContribution.create({
    collectiveRequestId: requestDoc._id,
    producerId: req.user._id,
    productId: mongoose.isValidObjectId(req.body.productId) ? req.body.productId : null,
    offeredQuantity,
    confirmedQuantity: 0,
    pricePerUnit,
    unit: String(req.body.unit || requestDoc.unit || 'kg').trim(),
    note: String(req.body.note || '').trim(),
    status: 'offered',
    isDemo: requestDoc.isDemo,
  });

  await createNotification({
    userId: requestDoc.buyerId,
    type: 'collective_contribution',
    title: `New collective contribution for ${requestDoc.productName}`,
    message: `${req.user.name} offered ${offeredQuantity} ${contribution.unit} for your collective requirement.`,
    metadata: { entityType: 'collective_request', entityId: requestDoc._id.toString() },
    isDemo: requestDoc.isDemo,
  });

  emitToUser(requestDoc.buyerId, 'collective.contribution.created', {
    collectiveRequestId: requestDoc._id.toString(),
    contributionId: contribution._id.toString(),
    offeredQuantity,
  });

  res.status(201).json({
    success: true,
    message: 'Contribution submitted',
    data: { ...contribution.toObject(), id: contribution._id.toString() },
  });
}

export async function updateContribution(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Contribution not found' });
  }
  const contribution = await ProducerContribution.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!contribution) return res.status(404).json({ success: false, message: 'Contribution not found' });

  const requestDoc = await CollectiveRequest.findById(contribution.collectiveRequestId);
  if (!requestDoc) return res.status(404).json({ success: false, message: 'Collective request not found' });

  const actorRole = normalizeRole(req.user.role);
  const isAdmin = [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN].includes(actorRole);
  const isBuyerOwner = requestDoc.buyerId.equals(req.user._id);
  const isProducerOwner = contribution.producerId.equals(req.user._id);

  const nextStatus = req.body.status;
  if (['confirmed', 'rejected'].includes(nextStatus)) {
    if (!isAdmin && !isBuyerOwner) {
      return res.status(403).json({ success: false, message: 'Only the buyer or admin can confirm or reject a contribution' });
    }
    if (contribution.status !== 'offered') {
      return res.status(409).json({ success: false, message: `Contribution is already ${contribution.status}` });
    }

    if (nextStatus === 'confirmed') {
      const confirmQty = Number(req.body.confirmedQuantity || contribution.offeredQuantity);
      if (contribution.productId) {
        const reserved = await Product.findOneAndUpdate(
          { _id: contribution.productId, availableStock: { $gte: confirmQty } },
          { $inc: { availableStock: -confirmQty } },
          { new: true },
        );
        if (!reserved) {
          return res.status(409).json({
            success: false,
            message: 'Insufficient producer stock to confirm this collective contribution',
          });
        }
      }
      contribution.confirmedQuantity = confirmQty;
      contribution.status = 'confirmed';
      await contribution.save();

      const updatedRequest = await CollectiveRequest.findByIdAndUpdate(
        requestDoc._id,
        { $inc: { confirmedQuantity: confirmQty } },
        { new: true },
      );

      if (updatedRequest.confirmedQuantity >= updatedRequest.requiredQuantity) {
        updatedRequest.status = 'target_reached';
        await updatedRequest.save();

        const participants = await ProducerContribution.find({
          collectiveRequestId: updatedRequest._id,
          status: 'confirmed',
        }).select('producerId').lean();

        const notifyIds = new Set([updatedRequest.buyerId.toString(), ...participants.map((p) => p.producerId.toString())]);
        emitToUsers([...notifyIds], 'collective.target.reached', {
          collectiveRequestId: updatedRequest._id.toString(),
          confirmedQuantity: updatedRequest.confirmedQuantity,
          requiredQuantity: updatedRequest.requiredQuantity,
        });
        await Promise.all(
          [...notifyIds].map((uid) =>
            createNotification({
              userId: uid,
              type: 'collective_target_reached',
              title: `Collective target reached: ${updatedRequest.productName}`,
              message: `${updatedRequest.confirmedQuantity}/${updatedRequest.requiredQuantity} ${updatedRequest.unit} confirmed!`,
              metadata: { entityType: 'collective_request', entityId: updatedRequest._id.toString() },
              isDemo: updatedRequest.isDemo,
            }),
          ),
        );
      } else if (updatedRequest.status === 'open') {
        updatedRequest.status = 'partially_committed';
        await updatedRequest.save();
      }
    } else {
      contribution.status = 'rejected';
      await contribution.save();
    }
  } else if (['preparing', 'ready_for_pickup', 'fulfilled', 'withdrawn'].includes(nextStatus)) {
    if (!isAdmin && !isProducerOwner) {
      return res.status(403).json({ success: false, message: 'Only the contributing producer can update fulfilment status' });
    }
    contribution.status = nextStatus;
    await contribution.save();
  } else {
    return res.status(400).json({ success: false, message: 'Invalid contribution status update' });
  }

  res.json({
    success: true,
    message: `Contribution updated to ${contribution.status}`,
    data: { ...contribution.toObject(), id: contribution._id.toString() },
  });
}

