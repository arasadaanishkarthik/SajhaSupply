import mongoose from 'mongoose';

const deliveryTimelineSchema = new mongoose.Schema({
  status: { type: String, required: true },
  label: { type: String, required: true },
  note: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now },
}, { _id: false });

const deliverySchema = new mongoose.Schema({
  taskCode: { type: String, required: true, unique: true, index: true },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null, index: true },
  orderIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Order' }],
  groupOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupOrder', default: null, index: true },
  deliveryMode: { type: String, enum: ['individual', 'collection_point'], default: 'individual' },
  deliveryPartnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  partnerName: { type: String, default: '' },
  vehicle: { type: String, default: '' },
  supplierUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  shopkeeperId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  productSummary: { type: String, required: true },
  totalUnits: { type: Number, default: 1, min: 1 },
  pickupLocation: { type: String, default: 'Supplier Depot' },
  pickupAddress: { type: String, default: '' },
  dropLocation: { type: String, default: 'Village Hub' },
  dropAddress: { type: String, default: '' },
  village: { type: String, default: '', index: true },
  status: {
    type: String,
    enum: ['pending_assignment', 'assigned', 'accepted', 'declined', 'picked_up', 'in_transit', 'delivered', 'cancelled'],
    default: 'pending_assignment',
    index: true,
  },
  proofOfDelivery: {
    photoUrl: { type: String, default: '' },
    recipientName: { type: String, default: '' },
    recipientPhone: { type: String, default: '' },
    notes: { type: String, default: '' },
    confirmedAt: { type: Date, default: null },
  },
  verificationCode: { type: String, trim: true, default: '' },
  verifiedByCode: { type: Boolean, default: false },
  timeline: [deliveryTimelineSchema],
  assignedAt: { type: Date, default: null },
  pickedUpAt: { type: Date, default: null },
  deliveredAt: { type: Date, default: null },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

deliverySchema.index({ deliveryPartnerId: 1, status: 1, isDemo: 1 });
deliverySchema.index({ orderIds: 1 });

export default mongoose.model('Delivery', deliverySchema);
