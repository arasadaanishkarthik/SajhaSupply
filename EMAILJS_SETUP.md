# EmailJS integration

The project uses the existing Account template and combined Orders & Community Updates template. Their HTML lives in the EmailJS account and is not recreated or changed here.

## Configuration

The frontend is Vite. Set `VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_PUBLIC_KEY`,
`VITE_EMAILJS_ACCOUNT_TEMPLATE_ID`, and `VITE_EMAILJS_UPDATES_TEMPLATE_ID` in
the root `.env`, then restart Vite. The public key and IDs are client-facing by
design. Never put a private key in a `VITE_` variable.

Sensitive backend mail requires `backend/.env`, based on
`backend/.env.example`. Configure its EmailJS credentials there alongside
MongoDB and JWT settings. `FRONTEND_URL` is used to construct password-reset
links. The backend sends through EmailJS REST and uses the private key as
`accessToken`, per the [EmailJS REST API](https://www.emailjs.com/docs/rest-api/send/).

Configured template IDs:

- Account: `template_myz8eoz`
- Orders & Community Updates: `template_rqje7k6`

## Shared template variables

Both templates use the exact variables `to_name`, `to_email`, `subject`, `heading`, `message`, `details`, `action_text`, `action_url`, and `footer_text`. Recipient, name, subject, heading, and message are required; optional fields are sent as strings.

## Reusable service

`src/services/emailService.js` exports `sendAccountEmail(values)` and `sendUpdateEmail(values)`. Both return `{ success, message, status? }`, validate required fields, coalesce in-flight duplicates, suppress immediate duplicate sends briefly after success, and log development errors without email contents or credentials.

## Current integration status

- `sendAccountEmail()` and `sendUpdateEmail()` are reusable browser helpers, but the current website registration and Contact Us pages do not call them. Those pages simulate their outcomes locally; registration does not create an API account or automatically send a welcome message.
- The backend `POST /api/auth/forgot-password` endpoint uses the Account template when backend mail configuration is present. The backend stores a SHA-256 hash of a random one-time token with a 30-minute expiry. The current website forgot-password page is a demo simulation and is not wired to this endpoint; the reset page component is not currently registered as an app route.
- `sendUpdateEmail()` has no current call site. Order and dashboard actions are simulated/local and do not send order emails.

## Verification

On 2026-11-29, one manual welcome-email test was invoked through the local
website using the configured Account template and browser SDK. EmailJS
responded with HTTP 200 and the client reported that the request was accepted.
This confirms provider acceptance, not delivery to the recipient's inbox.

A separate server-side request made with the browser public key was rejected
with HTTP 403 because this EmailJS account disables API access from
non-browser environments. The browser SDK path succeeded; the backend sender
using its private key has not been live-tested in this environment.



