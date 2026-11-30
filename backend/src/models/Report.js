import mongoose from 'mongoose';

const internalNoteSchema = new mongoose.Schema({
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  authorName: { type: String, trim: true, default: '' },
  authorRole: { type: String, trim: true, default: '' },
  note: { type: String, required: true, trim: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const reportSchema = new mongoose.Schema({
  reportType: {
    type: String,
    enum: ['listing', 'user', 'order', 'complaint'],
    required: true,
    index: true,
  },
  reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  targetModel: { type: String, enum: ['Product', 'User', 'Order', 'None'], default: 'None' },
  targetId: { type: String, trim: true, default: '', index: true },
  reportedUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  reason: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, default: '', maxlength: 2000 },
  priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium', index: true },
  status: {
    type: String,
    enum: ['open', 'in_review', 'escalated', 'resolved', 'dismissed'],
    default: 'open',
    index: true,
  },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  internalNotes: [internalNoteSchema],
  escalatedToAdmin: { type: Boolean, default: false, index: true },
  escalationReason: { type: String, trim: true, default: '', maxlength: 600 },
  escalatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  escalatedAt: { type: Date, default: null },
  resolutionNote: { type: String, trim: true, default: '', maxlength: 1000 },
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resolvedAt: { type: Date, default: null },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

reportSchema.index({ isDemo: 1, status: 1, reportType: 1, createdAt: -1 });

export default mongoose.model('Report', reportSchema);

