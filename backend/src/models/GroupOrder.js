import mongoose from 'mongoose';

const thresholdSchema = new mongoose.Schema({
  qty: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true, min: 0 },
  label: { type: String, trim: true, default: 'Bulk Tier' },
}, { _id: false });

const statusHistorySchema = new mongoose.Schema({
  status: { type: String, required: true },
  note: { type: String, default: '' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedAt: { type: Date, default: Date.now },
}, { _id: false });

const groupOrderSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, default: '', maxlength: 1500 },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  productName: { type: String, required: true },
  productVariant: { type: String, default: '' },
  productImage: { type: String, default: '' },
  unit: { type: String, default: 'unit' },
  supplierId: { type: String, default: '' },
  supplierUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  supplierName: { type: String, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  village: { type: String, required: true, trim: true, index: true },
  district: { type: String, trim: true, default: '' },
  state: { type: String, trim: true, default: '' },
  deliveryMode: { type: String, enum: ['collection_point', 'individual'], default: 'collection_point' },
  collectionPointAddress: { type: String, trim: true, default: '' },
  targetQty: { type: Number, required: true, min: 1 },
  currentQty: { type: Number, default: 0, min: 0 },
  unitPrice: { type: Number, required: true, min: 0 },
  bulkPrice: { type: Number, required: true, min: 0 },
  lockedBulkPrice: { type: Number, default: null },
  savingsPerUnit: { type: Number, default: 0, min: 0 },
  minThresholds: [thresholdSchema],
  deadline: { type: Date, required: true, index: true },
  status: {
    type: String,
    enum: ['active', 'target_achieved', 'quoted', 'confirming', 'confirmed', 'processing', 'dispatched', 'delivered', 'rejected', 'cancelled', 'expired'],
    default: 'active',
    index: true,
  },
  quotation: {
    unitPrice: { type: Number, default: null },
    confirmedStock: { type: Number, default: null },
    note: { type: String, default: '' },
    submittedAt: { type: Date, default: null },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  statusHistory: [statusHistorySchema],
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

groupOrderSchema.index({ village: 1, status: 1, isDemo: 1 });
groupOrderSchema.index({ status: 1, deadline: 1 });
groupOrderSchema.index({ supplierUserId: 1, status: 1, isDemo: 1 });

export default mongoose.model('GroupOrder', groupOrderSchema);
