import mongoose from 'mongoose';

const producerProfileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  businessName: { type: String, required: true, trim: true, maxlength: 140 },
  producerType: { type: String, trim: true, default: 'Farmer', maxlength: 80 },
  description: { type: String, trim: true, default: '', maxlength: 1000 },
  village: { type: String, trim: true, default: '' },
  mandal: { type: String, trim: true, default: '' },
  district: { type: String, trim: true, default: '' },
  state: { type: String, trim: true, default: '' },
  pinCode: { type: String, trim: true, default: '' },
  coordinates: {
    type: { type: String, enum: ['Point'] },
    coordinates: { type: [Number], default: undefined }, // [longitude, latitude]
  },
  verificationDocuments: [{ type: String }],
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true, collection: 'producer_profiles' });

producerProfileSchema.index({ coordinates: '2dsphere' }, { sparse: true });

export default mongoose.model('ProducerProfile', producerProfileSchema);

