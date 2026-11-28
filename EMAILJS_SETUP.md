# EmailJS integration

The project uses the existing Account template and combined Orders & Community Updates template. Their HTML lives in the EmailJS account and is not recreated or changed here.

## Configuration

The frontend is Vite. Copy `.env.example` to `.env`, set the EmailJS service ID, public key, template IDs, support inbox, and website URL, then restart Vite. The public key and IDs are client-facing by design. Never put a private key in a `VITE_` variable.

Sensitive backend mail requires `backend/.env`, based on `backend/.env.example`. Set the EmailJS private key there along with MongoDB, JWT, and `FRONTEND_URL`. The backend sends through EmailJS REST and uses the private key as `accessToken`, per the [EmailJS REST API](https://www.emailjs.com/docs/rest-api/send/).

Configured template IDs:

- Account: `template_myz8eoz`
- Orders & Community Updates: `template_rqje7k6`

## Shared template variables

Both templates use the exact variables `to_name`, `to_email`, `subject`, `heading`, `message`, `details`, `action_text`, `action_url`, and `footer_text`. Recipient, name, subject, heading, and message are required; optional fields are sent as strings.

## Reusable service

`src/services/emailService.js` exports `sendAccountEmail(values)` and `sendUpdateEmail(values)`. Both return `{ success, message, status? }`, validate required fields, coalesce in-flight duplicates, suppress immediate duplicate sends briefly after success, and log development errors without email contents or credentials.

## Integrated flows

- Successful registration sends a welcome message after backend registration succeeds. Email failure is reported separately and does not undo account creation.
- Contact Us submits to `VITE_EMAILJS_SUPPORT_EMAIL` using the combined Updates template. Its layout is unchanged; loading/disabled state and Sonner feedback are used during submission.
- Password recovery uses the backend Account template. The backend generates a random one-time token, stores its SHA-256 hash, expires it after 30 minutes, and validates it on reset. Set `FRONTEND_URL` to the deployed site base such as `https://arasadaanishkarthik.github.io/SajhaSupply/`.
- `sendUpdateEmail()` is ready for real order confirmations, status changes, cancellations, supplier, and community notices. Checkout/order dashboard actions are currently simulated/local, so they do not send order emails.

## Verification

The Vite production build and backend JavaScript syntax checks pass, and the dev server returned HTTP 200. One requested test welcome-email call was made using the configured Account template and deployed site action URL. EmailJS rejected it with HTTP 403: “API access from non-browser environments is currently disabled.” No email was delivered. Do not retry until the EmailJS account owner enables **API access from non-browser environments** under Account → Security, or the exact test is invoked once through a real browser session. After enabling, the test recipient inbox and EmailJS history must confirm receipt/success.
