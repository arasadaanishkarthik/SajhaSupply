import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  actorName: { type: String, trim: true, default: '' },
  actorRole: { type: String, trim: true, default: '' },
  actorCanonicalRole: { type: String, trim: true, default: '' },
  action: { type: String, required: true, trim: true, index: true },
  targetType: { type: String, required: true, trim: true, index: true },
  targetId: { type: String, trim: true, default: '' },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

auditLogSchema.index({ isDemo: 1, createdAt: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
