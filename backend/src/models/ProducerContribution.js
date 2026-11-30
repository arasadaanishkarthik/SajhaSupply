import mongoose from 'mongoose';

const producerContributionSchema = new mongoose.Schema({
  collectiveRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'CollectiveRequest', required: true, index: true },
  producerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
  offeredQuantity: { type: Number, required: true, min: 1 },
  confirmedQuantity: { type: Number, default: 0, min: 0 },
  pricePerUnit: { type: Number, required: true, min: 0 },
  unit: { type: String, default: 'kg', trim: true },
  note: { type: String, trim: true, default: '', maxlength: 500 },
  status: {
    type: String,
    enum: ['offered', 'confirmed', 'preparing', 'ready_for_pickup', 'fulfilled', 'rejected', 'withdrawn'],
    default: 'offered',
    index: true,
  },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

producerContributionSchema.index({ collectiveRequestId: 1, producerId: 1 });

export default mongoose.model('ProducerContribution', producerContributionSchema);

