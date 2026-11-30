import mongoose from 'mongoose';
import Favourite from '../models/Favourite.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { toLegacyProduct } from './productController.js';

export async function listFavourites(req, res) {
  const query = { userId: req.user._id, ...demoFilterForUser(req.user) };
  if (req.query.targetType && ['product', 'producer'].includes(req.query.targetType)) {
    query.targetType = req.query.targetType;
  }

  const favs = await Favourite.find(query).sort({ createdAt: -1 }).lean();
  const productIds = favs.filter((f) => f.targetType === 'product').map((f) => f.targetId);
  const producerIds = favs.filter((f) => f.targetType === 'producer').map((f) => f.targetId);

  const [products, producers] = await Promise.all([
    productIds.length ? Product.find({ _id: { $in: productIds } }).lean() : [],
    producerIds.length
      ? User.find({ _id: { $in: producerIds } })
        .select('name company village district state location rating verificationStatus')
        .lean()
      : [],
  ]);

  const productMap = new Map(products.map((p) => [p._id.toString(), toLegacyProduct(p)]));
  const producerMap = new Map(
    producers.map((p) => [
      p._id.toString(),
      {
        id: p._id.toString(),
        name: p.company || p.name,
        contact: p.name,
        location: p.location || [p.village, p.district, p.state].filter(Boolean).join(', '),
        rating: p.rating ?? 4.5,
      },
    ]),
  );

  const enriched = favs.map((f) => ({
    id: f._id.toString(),
    targetType: f.targetType,
    targetId: f.targetId.toString(),
    item: f.targetType === 'product'
      ? productMap.get(f.targetId.toString()) || null
      : producerMap.get(f.targetId.toString()) || null,
    createdAt: f.createdAt,
  }));

  res.json({
    success: true,
    message: 'Favourites fetched',
    data: enriched,
  });
}

export async function addFavourite(req, res) {
  const { targetType, targetId } = req.body;
  if (!mongoose.isValidObjectId(targetId)) {
    return res.status(404).json({ success: false, message: 'Target not found' });
  }

  const targetObjId = new mongoose.Types.ObjectId(targetId);
  if (targetType === 'product') {
    const exists = await Product.exists({ _id: targetObjId, ...demoFilterForUser(req.user) });
    if (!exists) return res.status(404).json({ success: false, message: 'Product not found' });
  } else {
    const exists = await User.exists({
      _id: targetObjId,
      role: { $in: ['supplier', 'producer'] },
      ...demoFilterForUser(req.user),
    });
    if (!exists) return res.status(404).json({ success: false, message: 'Producer not found' });
  }

  const fav = await Favourite.findOneAndUpdate(
    { userId: req.user._id, targetType, targetId: targetObjId },
    { $setOnInsert: { isDemo: Boolean(req.user.isDemo) } },
    { upsert: true, new: true },
  );

  res.status(201).json({
    success: true,
    message: 'Added to favourites',
    data: {
      id: fav._id.toString(),
      targetType: fav.targetType,
      targetId: fav.targetId.toString(),
    },
  });
}

export async function removeFavourite(req, res) {
  const { targetType, targetId } = req.params;
  if (!['product', 'producer'].includes(targetType) || !mongoose.isValidObjectId(targetId)) {
    return res.status(404).json({ success: false, message: 'Favourite not found' });
  }

  await Favourite.findOneAndDelete({
    userId: req.user._id,
    targetType,
    targetId,
  });

  res.json({ success: true, message: 'Removed from favourites' });
}

