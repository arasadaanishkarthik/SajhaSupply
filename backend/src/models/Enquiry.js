import mongoose from 'mongoose';

const producerResponseSchema = new mongoose.Schema({
  action: { type: String, enum: ['accept', 'reject', 'revise'] },
  revisedPrice: { type: Number, min: 0 },
  revisedQuantity: { type: Number, min: 1 },
  note: { type: String, trim: true, default: '', maxlength: 1000 },
  respondedAt: { type: Date },
}, { _id: false });

const enquirySchema = new mongoose.Schema({
  buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  producerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  productName: { type: String, required: true, trim: true },
  requestedQuantity: { type: Number, required: true, min: 1 },
  unit: { type: String, default: 'unit', trim: true },
  proposedPrice: { type: Number, min: 0, default: null },
  message: { type: String, trim: true, default: '', maxlength: 1000 },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected', 'revised', 'confirmed', 'cancelled', 'expired'],
    default: 'pending',
    index: true,
  },
  producerResponse: { type: producerResponseSchema, default: undefined },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

enquirySchema.index({ buyerId: 1, createdAt: -1 });
enquirySchema.index({ producerId: 1, status: 1, createdAt: -1 });

export default mongoose.model('Enquiry', enquirySchema);

