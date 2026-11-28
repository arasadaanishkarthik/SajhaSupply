const templateIds = {
  account: () => process.env.EMAILJS_ACCOUNT_TEMPLATE_ID,
  updates: () => process.env.EMAILJS_UPDATES_TEMPLATE_ID,
};
let sendQueue = Promise.resolve();
let previousSendAt = 0;

export function isEmailConfigured(template = 'account') {
  return Boolean(process.env.EMAILJS_SERVICE_ID && process.env.EMAILJS_PUBLIC_KEY && process.env.EMAILJS_PRIVATE_KEY && templateIds[template]?.());
}

export function sendEmail(template, variables) {
  const templateId = templateIds[template]?.();
  if (!templateId || !isEmailConfigured(template)) throw new Error('Email delivery is not configured on the server.');

  const delivery = sendQueue.then(async () => {
    const wait = Math.max(0, 1000 - (Date.now() - previousSendAt));
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    previousSendAt = Date.now();
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: process.env.EMAILJS_SERVICE_ID,
        template_id: templateId,
        user_id: process.env.EMAILJS_PUBLIC_KEY,
        accessToken: process.env.EMAILJS_PRIVATE_KEY,
        template_params: variables,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const providerMessage = await response.text().catch(() => '');
      throw new Error(`EmailJS delivery failed (${response.status}): ${providerMessage.slice(0, 200)}`);
    }
  });
  sendQueue = delivery.catch(() => {});
  return delivery;
}
