import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: {
    type: String,
    enum: [
      'new_order',
      'order_accepted',
      'order_rejected',
      'order_processing',
      'order_dispatched',
      'order_delivered',
      'order_cancelled',
      'group_progress',
      'group_target_achieved',
      'group_confirmed',
      'group_rejected',
      'group_cancelled',
      'delivery_assigned',
      'stock_alert',
      'price_change',
      'dispute_created',
      'dispute_resolved',
      'group_expired',
      'payment_paid',
      'verification_update',
      'product_moderation',
      'enquiry_created',
      'enquiry_responded',
      'enquiry_confirmed',
      'collective_contribution',
      'collective_target_reached',
      'report_update',
      'support_ticket',
      'case_escalated',
      'system',
    ],
    required: true,
    index: true,
  },
  title: { type: String, required: true, trim: true, maxlength: 140 },
  message: { type: String, required: true, trim: true, maxlength: 600 },
  isRead: { type: Boolean, default: false, index: true },
  readAt: { type: Date, default: null },
  metadata: {
    entityType: { type: String, default: '' },
    entityId: { type: String, default: '' },
    link: { type: String, default: '' },
    extra: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  channels: {
    inApp: { type: Boolean, default: true },
    emailSent: { type: Boolean, default: false },
    pushQueued: { type: Boolean, default: false },
  },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

notificationSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
