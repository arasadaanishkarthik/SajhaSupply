import AuditLog from '../models/AuditLog.js';

export async function recordAudit({ actor = null, action, targetType, targetId = '', details = {}, isDemo = false }) {
  try {
    await AuditLog.create({
      actorId: actor?._id || null,
      actorName: actor?.name || '',
      actorRole: actor?.role || '',
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      details,
      isDemo: Boolean(actor?.isDemo ?? isDemo),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('Audit log write failed:', err.message);
    }
  }
}
