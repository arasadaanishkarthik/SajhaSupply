import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema({
  invoiceNo: { type: String, required: true, unique: true, index: true },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true, index: true },
  shopkeeperId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  supplierUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  orderType: { type: String, enum: ['individual', 'collective'], default: 'individual' },
  buyerDetails: {
    name: String,
    shopName: String,
    village: String,
    district: String,
    state: String,
    phone: String,
    email: String,
  },
  sellerDetails: {
    name: String,
    company: String,
    location: String,
    phone: String,
    email: String,
  },
  items: [{
    productName: String,
    productVariant: String,
    unit: String,
    quantity: Number,
    retailUnitPrice: Number,
    unitPrice: Number,
    lineTotal: Number,
    savings: Number,
  }],
  subtotalAmount: { type: Number, required: true, min: 0 },
  deliveryCharge: { type: Number, default: 0, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  totalSavings: { type: Number, default: 0, min: 0 },
  issuedAt: { type: Date, default: Date.now },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

export default mongoose.model('Invoice', invoiceSchema);
