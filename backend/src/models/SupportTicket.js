import mongoose from 'mongoose';

const ticketMessageSchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  senderName: { type: String, trim: true, default: '' },
  senderRole: { type: String, trim: true, default: '' },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  isInternal: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const supportTicketSchema = new mongoose.Schema({
  ticketNumber: { type: String, required: true, unique: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  userRole: { type: String, trim: true, default: '' },
  subject: { type: String, required: true, trim: true, maxlength: 200 },
  category: {
    type: String,
    enum: ['account', 'order', 'listing', 'payment', 'delivery', 'other'],
    default: 'other',
  },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium', index: true },
  status: {
    type: String,
    enum: ['open', 'in_progress', 'escalated', 'resolved', 'closed'],
    default: 'open',
    index: true,
  },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  messages: [ticketMessageSchema],
  escalatedToAdmin: { type: Boolean, default: false, index: true },
  escalationReason: { type: String, trim: true, default: '', maxlength: 600 },
  escalatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  escalatedAt: { type: Date, default: null },
  resolutionNote: { type: String, trim: true, default: '', maxlength: 1000 },
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resolvedAt: { type: Date, default: null },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

supportTicketSchema.index({ isDemo: 1, status: 1, createdAt: -1 });

export default mongoose.model('SupportTicket', supportTicketSchema);

