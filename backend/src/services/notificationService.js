import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { isEmailConfigured, sendEmail } from './emailService.js';
import { emitToUser } from './socketService.js';

const IMPORTANT_EMAIL_TYPES = new Set([
  'new_order',
  'order_accepted',
  'order_rejected',
  'order_dispatched',
  'order_delivered',
  'group_target_achieved',
  'group_confirmed',
  'delivery_assigned',
]);

export async function createNotification({
  userId,
  user = null,
  type,
  title,
  message,
  metadata = {},
  isDemo,
}) {
  const recipient = user || (await User.findById(userId).lean());
  if (!recipient) return null;

  const prefs = recipient.notificationPreferences || {};
  const demoFlag = typeof isDemo === 'boolean' ? isDemo : Boolean(recipient.isDemo);

  const isOrderEvent = type.startsWith('order_') || type === 'new_order' || type === 'delivery_assigned';
  const isGroupEvent = type.startsWith('group_');
  const isStockEvent = type === 'stock_alert' || type === 'price_change';

  if (isOrderEvent && prefs.orderUpdates === false) return null;
  if (isGroupEvent && prefs.groupUpdates === false) return null;
  if (isStockEvent && prefs.stockAlerts === false) return null;
  if (prefs.inApp === false) return null;

  let emailSent = false;
  if (
    !demoFlag &&
    IMPORTANT_EMAIL_TYPES.has(type) &&
    prefs.email !== false &&
    isEmailConfigured('updates') &&
    recipient.email
  ) {
    try {
      const frontend = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
      await sendEmail('updates', {
        to_name: recipient.name,
        to_email: recipient.email,
        subject: `SajhaSupply: ${title}`,
        heading: title,
        message,
        action_text: 'Open SajhaSupply',
        action_url: `${frontend}/#/${metadata?.link?.replace(/^\//, '') || 'login'}`,
        details: metadata?.entityId ? `Reference ID: ${metadata.entityId}` : 'Real-time SajhaSupply notification',
        footer_text: 'SajhaSupply Notifications',
      });
      emailSent = true;
    } catch (error) {
      console.error('Notification email error:', error.message);
    }
  }

  const pushQueued = Boolean(
    !demoFlag &&
      prefs.push !== false &&
      Array.isArray(recipient.pushTokens) &&
      recipient.pushTokens.length > 0,
  );

  const created = await Notification.create({
    userId: recipient._id,
    type,
    title,
    message,
    metadata,
    channels: {
      inApp: true,
      emailSent,
      pushQueued,
    },
    isDemo: demoFlag,
  });

  emitToUser(recipient._id, 'notification.created', {
    id: created._id.toString(),
    type: created.type,
    title: created.title,
    message: created.message,
    metadata: created.metadata,
    createdAt: created.createdAt,
  });

  return created;
}

export async function notifyMany(userIds, payloadBuilder) {
  const uniqueIds = [...new Set(userIds.filter(Boolean).map((id) => id.toString()))];
  const results = [];
  for (const id of uniqueIds) {
    const payload = typeof payloadBuilder === 'function' ? payloadBuilder(id) : payloadBuilder;
    const doc = await createNotification({ userId: id, ...payload });
    if (doc) results.push(doc);
  }
  return results;
}
