import emailjs from '@emailjs/browser';

const config = {
  serviceId: import.meta.env.VITE_EMAILJS_SERVICE_ID,
  publicKey: import.meta.env.VITE_EMAILJS_PUBLIC_KEY,
  templates: {
    account: import.meta.env.VITE_EMAILJS_ACCOUNT_TEMPLATE_ID,
    updates: import.meta.env.VITE_EMAILJS_UPDATES_TEMPLATE_ID,
  },
};

const inFlight = new Map();
const recentlySent = new Map();
const sharedVariables = (values) => ({
  to_name: values.to_name || '',
  to_email: values.to_email || '',
  subject: values.subject || '',
  heading: values.heading || '',
  message: values.message || '',
  action_text: values.action_text || '',
  action_url: values.action_url || '',
  details: typeof values.details === 'string' ? values.details : JSON.stringify(values.details || ''),
  footer_text: values.footer_text || 'SajhaSupply · Collective Buying. Smarter Living.',
});

async function send(templateName, values) {
  const templateId = config.templates[templateName];
  if (!config.serviceId || !config.publicKey || !templateId) {
    return { success: false, message: `EmailJS ${templateName} template is not configured. Set the VITE_EMAILJS_* values and restart Vite.` };
  }
  const params = sharedVariables(values);
  const missing = ['to_name', 'to_email', 'subject', 'heading', 'message'].filter((key) => !params[key].trim());
  if (missing.length) return { success: false, message: `Missing required email fields: ${missing.join(', ')}.` };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.to_email)) return { success: false, message: 'A valid recipient email is required.' };
  if (params.action_text && !params.action_url) return { success: false, message: 'An action URL is required when action text is provided.' };
  if (params.action_url && !/^(https?:\/\/|mailto:)/i.test(params.action_url)) {
    return { success: false, message: 'Action URL must be an HTTP(S) or mailto link.' };
  }
  const key = `${templateName}:${params.to_email}:${params.subject}:${params.message}`;
  if (inFlight.has(key)) return inFlight.get(key);
  const recentTime = recentlySent.get(key);
  if (recentTime && Date.now() - recentTime < 2000) return Promise.resolve({ success: true, duplicate: true, message: 'Duplicate email suppressed.' });
  const request = emailjs.send(config.serviceId, templateId, params, { publicKey: config.publicKey })
    .then((result) => {
      recentlySent.set(key, Date.now());
      setTimeout(() => recentlySent.delete(key), 2000);
      return { success: true, message: 'Email accepted by EmailJS.', status: result.status };
    })
    .catch((error) => {
      if (import.meta.env.DEV) console.error(`[EmailJS:${templateName}] delivery failed`, error?.text || error?.message || 'Unknown EmailJS error');
      return { success: false, message: 'Email could not be sent. Check EmailJS configuration and try again.' };
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}

export const sendAccountEmail = (values) => send('account', values);
export const sendUpdateEmail = (values) => send('updates', values);

function getAppOriginUrl(routePath = '/') {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/#${routePath.startsWith('/') ? routePath : `/${routePath}`}`;
  }
  return `https://sajhasupply.in/#${routePath.startsWith('/') ? routePath : `/${routePath}`}`;
}

export function sendWelcomeEmail({ to_name, to_email, role = 'user', dashboardPath = '/' }) {
  if (!to_email || to_email.endsWith('@demo.com')) {
    return Promise.resolve({ success: false, skipped: true, message: 'Skipped demo email' });
  }
  return sendAccountEmail({
    to_name: to_name || 'SajhaSupply Member',
    to_email,
    subject: 'Welcome to SajhaSupply — Account & OTP Verified',
    heading: 'Welcome to SajhaSupply!',
    message: 'Your registration and 6-digit OTP verification are complete. Your account is now active and ready to use.',
    details: `Role: ${role} · Status: OTP Verified`,
    action_text: 'Open Your Dashboard',
    action_url: getAppOriginUrl(dashboardPath),
  });
}

export function sendOtpVerifiedEmail({ to_name, to_email, role = 'user', contactLabel = '', dashboardPath = '/' }) {
  if (!to_email || to_email.endsWith('@demo.com')) {
    return Promise.resolve({ success: false, skipped: true, message: 'Skipped demo email' });
  }
  return sendAccountEmail({
    to_name: to_name || 'SajhaSupply Member',
    to_email,
    subject: 'SajhaSupply Security Alert — OTP Verified',
    heading: 'OTP Verified Successfully',
    message: 'A 6-digit Two-Factor Authentication code was just verified for your SajhaSupply login.',
    details: `Role: ${role}${contactLabel ? ` · Verified via: ${contactLabel}` : ''}`,
    action_text: 'Open Your Dashboard',
    action_url: getAppOriginUrl(dashboardPath),
  });
}
