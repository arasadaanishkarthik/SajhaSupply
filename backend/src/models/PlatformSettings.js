import mongoose from 'mongoose';

const platformSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'global', unique: true },
  minBulkThreshold: { type: Number, default: 500, min: 1 },
  platformFeePercent: { type: Number, default: 1.5, min: 0, max: 25 },
  autoAssignDelivery: { type: Boolean, default: true },
  requireProductModeration: { type: Boolean, default: false },
  emailAlerts: { type: Boolean, default: true },
  smsAlertsToVillages: { type: Boolean, default: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

export default mongoose.model('PlatformSettings', platformSettingsSchema);
