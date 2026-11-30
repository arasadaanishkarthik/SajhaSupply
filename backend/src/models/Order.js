import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true },
  productVariant: { type: String, default: '' },
  unit: { type: String, default: 'unit' },
  quantity: { type: Number, required: true, min: 1 },
  fulfilledQuantity: { type: Number, default: 0, min: 0 },
  retailUnitPrice: { type: Number, required: true, min: 0 },
  unitPrice: { type: Number, required: true, min: 0 },
  lineTotal: { type: Number, required: true, min: 0 },
  savings: { type: Number, default: 0, min: 0 },
}, { _id: true });

const orderStatusHistorySchema = new mongoose.Schema({
  status: { type: String, required: true },
  note: { type: String, default: '' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedAt: { type: Date, default: Date.now },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true, index: true },
  orderType: { type: String, enum: ['individual', 'collective'], default: 'individual', index: true },
  shopkeeperId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  shopkeeperName: { type: String, required: true },
  shopName: { type: String, default: '' },
  village: { type: String, default: '' },
  district: { type: String, default: '' },
  state: { type: String, default: '' },
  deliveryAddress: { type: String, default: '' },
  supplierId: { type: String, default: '' },
  supplierUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  supplierName: { type: String, default: '' },
  groupOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupOrder', default: null, index: true },
  enquiryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Enquiry', default: null, index: true },
  items: [orderItemSchema],
  subtotalAmount: { type: Number, required: true, min: 0 },
  deliveryCharge: { type: Number, default: 0, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'INR', trim: true },
  totalSavings: { type: Number, default: 0, min: 0 },
  deliveryMode: { type: String, enum: ['individual', 'collection_point'], default: 'individual' },
  fulfilmentMethod: { type: String, enum: ['pickup', 'delivery', 'collection_point', 'individual'], default: 'individual' },
  status: {
    type: String,
    enum: [
      'pending',
      'accepted',
      'confirmed',
      'preparing',
      'ready_for_pickup',
      'processing',
      'dispatched',
      'picked_up',
      'delivered',
      'completed',
      'rejected',
      'cancelled',
      'partially_fulfilled',
    ],
    default: 'pending',
    index: true,
  },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'demo', 'refunded'], default: 'pending' },
  invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
  invoiceNo: { type: String, default: '' },
  deliveryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Delivery', default: null },
  statusHistory: [orderStatusHistorySchema],
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

orderSchema.index({ shopkeeperId: 1, createdAt: -1 });
orderSchema.index({ supplierUserId: 1, status: 1 });

export default mongoose.model('Order', orderSchema);
