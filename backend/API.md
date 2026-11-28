# SajhaSupply API (Phase 1)

Base URL: `http://localhost:5000`. JSON responses use `{ success, message, data }`; errors use `{ success: false, message, errors? }`.

## Authentication

- `POST /api/auth/register` — `{ name, email, password, phone?, village?, role? }`; password must be at least 8 characters. Returns `{ user, token }`.
- `POST /api/auth/login` — `{ email, password }`; returns `{ user, token }`.
- `GET /api/auth/me` — requires `Authorization: Bearer <token>`.
- `GET /api/auth/admin-only` — requires an admin bearer token.
- `POST /api/auth/forgot-password` — `{ email }`; sends a one-time recovery link through EmailJS when server mail configuration is present. The response does not disclose whether the account exists.
- `POST /api/auth/reset-password` — `{ token, password }`; consumes a valid, one-use reset token (password minimum 8 characters).

To create an administrator, set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique
`ADMIN_PASSWORD` in the local `backend/.env`, then run `npm run create-admin`.
The script is idempotent for an existing admin account and refuses to promote
an existing non-admin account. Never commit `backend/.env`.

## Products

- `GET /api/products` — optional `search`, `category` (category id), and `sort` (`price-asc`, `price-desc`, `rating`). Returns catalog fields compatible with the current website (`id`, `unitPrice`, `bulkPrice`, `minBulkQty`, `stock`) and database fields.
- `GET /api/products/:id` — accepts MongoDB id or returns 404 for invalid ids. Legacy mock ids are returned for compatibility in list data; details should use the database `_id`.

## Cart

All cart routes require a bearer token. The server derives the user from the token and calculates prices from stored products.

- `GET /api/cart`
- `POST /api/cart/items` — `{ productId, quantity }` (product id may be legacy mock id or MongoDB id).
- `PATCH /api/cart/items/:id` — `:id` is the returned `itemId`; body `{ quantity }`.
- `DELETE /api/cart/items/:id`

## Local configuration

Copy `.env.example` to `.env`, set `JWT_SECRET` and `MONGODB_URI`, then run `npm install`, `npm run seed`, and `npm run dev` in `backend/`. For Atlas, use the Atlas connection URI. Never expose `.env` to client apps.
