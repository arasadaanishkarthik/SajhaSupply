import mongoose from 'mongoose';

const bulkTierSchema = new mongoose.Schema({
  minQty: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true, min: 0 },
  label: { type: String, trim: true, default: 'Bulk Tier' },
}, { _id: false });

const productSchema = new mongoose.Schema({
  legacyId: { type: String, unique: true, sparse: true },
  name: { type: String, required: true, trim: true, maxlength: 140 },
  description: { type: String, default: '', maxlength: 2000 },
  category: { type: String, required: true, index: true },
  categoryId: { type: String, default: '', index: true },
  variant: { type: String, default: '' },
  image: { type: String, default: '' },
  images: [{ type: String }],
  price: { type: Number, required: true, min: 0 },
  wholesalePrice: { type: Number, required: true, min: 0 },
  minimumOrderQuantity: { type: Number, default: 1, min: 1 },
  bulkTiers: [bulkTierSchema],
  availableStock: { type: Number, default: 0, min: 0 },
  lowStockThreshold: { type: Number, default: 50, min: 0 },
  isAvailable: { type: Boolean, default: true, index: true },
  moderationStatus: { type: String, enum: ['active', 'flagged', 'removed'], default: 'active', index: true },
  supplier: { type: String, default: '' },
  supplierId: { type: String, default: '', index: true },
  supplierUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  location: { type: String, default: '' },
  serviceVillages: [{ type: String, trim: true }],
  unit: { type: String, default: 'unit' },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviews: { type: Number, default: 0, min: 0 },
  tags: [{ type: String }],
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: { createdAt: true, updatedAt: true } });

productSchema.index({ name: 'text', description: 'text', category: 'text', supplier: 'text', location: 'text' });
productSchema.index({ isDemo: 1, moderationStatus: 1, isAvailable: 1, categoryId: 1 });
productSchema.index({ supplierUserId: 1, isDemo: 1 });

export default mongoose.model('Product', productSchema);
