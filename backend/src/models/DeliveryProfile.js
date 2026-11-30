import mongoose from 'mongoose';

const deliveryProfileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  vehicleType: { type: String, trim: true, default: '', maxlength: 80 },
  vehicleNumber: { type: String, trim: true, uppercase: true, default: '', maxlength: 30 },
  licenseNumber: { type: String, trim: true, uppercase: true, default: '', maxlength: 40 },
  village: { type: String, trim: true, default: '' },
  district: { type: String, trim: true, default: '' },
  state: { type: String, trim: true, default: '' },
  pinCode: { type: String, trim: true, default: '' },
  serviceVillages: [{ type: String, trim: true }],
  isAvailable: { type: Boolean, default: true },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true, collection: 'delivery_profiles' });

export default mongoose.model('DeliveryProfile', deliveryProfileSchema);
