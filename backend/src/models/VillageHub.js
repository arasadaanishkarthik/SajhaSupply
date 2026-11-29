import mongoose from 'mongoose';

const villageHubSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  district: { type: String, required: true, trim: true, maxlength: 100 },
  state: { type: String, required: true, trim: true, maxlength: 100 },
  pinCode: { type: String, trim: true, default: '' },
  collectionCenterAddress: { type: String, trim: true, default: '' },
  activeShopkeepers: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

villageHubSchema.index({ name: 1, district: 1, isDemo: 1 }, { unique: true });

export default mongoose.model('VillageHub', villageHubSchema);
