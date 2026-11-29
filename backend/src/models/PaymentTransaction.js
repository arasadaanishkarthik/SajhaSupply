import mongoose from 'mongoose';

const paymentTransactionSchema = new mongoose.Schema({
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  supplierUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  provider: { type: String, enum: ['razorpay'], default: 'razorpay' },
  gatewayOrderId: { type: String, unique: true, sparse: true, trim: true },
  gatewayPaymentId: { type: String, unique: true, sparse: true, trim: true },
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'INR' },
  status: {
    type: String,
    enum: ['created', 'authorized', 'paid', 'failed', 'refunded'],
    default: 'created',
    index: true,
  },
  verifiedVia: { type: String, enum: ['client_signature', 'webhook', ''], default: '' },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

paymentTransactionSchema.index({ userId: 1, isDemo: 1, createdAt: -1 });

export default mongoose.model('PaymentTransaction', paymentTransactionSchema);
