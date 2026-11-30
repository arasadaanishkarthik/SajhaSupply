import mongoose from 'mongoose';

const collectiveRequestSchema = new mongoose.Schema({
  buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  productName: { type: String, required: true, trim: true, maxlength: 140 },
  categoryId: { type: String, trim: true, default: '', index: true },
  requiredQuantity: { type: Number, required: true, min: 1 },
  confirmedQuantity: { type: Number, default: 0, min: 0 },
  unit: { type: String, default: 'kg', trim: true },
  preferredPrice: { type: Number, min: 0, default: 0 },
  description: { type: String, trim: true, default: '', maxlength: 1000 },
  location: {
    village: { type: String, trim: true, default: '' },
    mandal: { type: String, trim: true, default: '' },
    district: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
  },
  targetDate: { type: Date, default: null },
  status: {
    type: String,
    enum: ['open', 'partially_committed', 'target_reached', 'confirmed', 'in_fulfilment', 'completed', 'cancelled'],
    default: 'open',
    index: true,
  },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

collectiveRequestSchema.index({ isDemo: 1, status: 1, createdAt: -1 });

export default mongoose.model('CollectiveRequest', collectiveRequestSchema);

