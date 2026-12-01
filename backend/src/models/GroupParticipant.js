import mongoose from 'mongoose';

const groupParticipantSchema = new mongoose.Schema({
  groupOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupOrder', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  shopkeeperName: { type: String, required: true, trim: true },
  shopName: { type: String, trim: true, default: '' },
  village: { type: String, required: true, trim: true },
  district: { type: String, trim: true, default: '' },
  quantity: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ['joined', 'withdrawn', 'converted'], default: 'joined', index: true },
  approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  approvedAt: { type: Date, default: null },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

groupParticipantSchema.index({ groupOrderId: 1, userId: 1 }, { unique: true });

export default mongoose.model('GroupParticipant', groupParticipantSchema);
