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
  currency: { type: String, default: 'INR', trim: true },
  wholesalePrice: { type: Number, required: true, min: 0 },
  minimumOrderQuantity: { type: Number, default: 1, min: 1 },
  bulkTiers: [bulkTierSchema],
  availableStock: { type: Number, default: 0, min: 0 },
  lowStockThreshold: { type: Number, default: 50, min: 0 },
  orderDeadline: { type: Date, default: null },
  deliveryAvailable: { type: Boolean, default: true },
  isAvailable: { type: Boolean, default: true, index: true },
  availabilityStatus: { type: String, enum: ['in_stock', 'low_stock', 'out_of_stock'], default: 'in_stock', index: true },
  moderationStatus: {
    type: String,
    enum: ['pending_review', 'approved', 'active', 'changes_requested', 'rejected', 'flagged', 'removed'],
    default: 'active',
    index: true,
  },
  moderationNote: { type: String, trim: true, default: '', maxlength: 1000 },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
  supplier: { type: String, default: '' },
  supplierId: { type: String, default: '', index: true },
  supplierUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  location: { type: String, default: '' },
  locationDetails: {
    village: { type: String, trim: true, default: '' },
    mandal: { type: String, trim: true, default: '' },
    district: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    coordinates: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number], default: undefined },
    },
  },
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
productSchema.index({ 'locationDetails.coordinates': '2dsphere' }, { sparse: true });

export default mongoose.model('Product', productSchema);
