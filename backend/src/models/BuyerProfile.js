import mongoose from 'mongoose';

const buyerProfileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  buyerType: {
    type: String,
    enum: ['individual', 'shopkeeper', 'wholesaler', 'business'],
    default: 'shopkeeper',
  },
  businessName: { type: String, trim: true, default: '', maxlength: 140 },
  preferredLocation: { type: String, trim: true, default: '' },
  village: { type: String, trim: true, default: '' },
  mandal: { type: String, trim: true, default: '' },
  district: { type: String, trim: true, default: '' },
  state: { type: String, trim: true, default: '' },
  pinCode: { type: String, trim: true, default: '' },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true, collection: 'buyer_profiles' });

export default mongoose.model('BuyerProfile', buyerProfileSchema);

