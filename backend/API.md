# SajhaSupply API

Base URL: `http://localhost:5000`. JSON responses use `{ success, message, data }`; errors use `{ success: false, message, code?, errors? }`.

## Authentication (Supabase Auth + MongoDB Profiles)

All protected API routes validate **Supabase access tokens** via `jose` against Supabase JWKS (`${SUPABASE_URL}/auth/v1/.well-known/jwks.json`), checking signature, issuer (`${SUPABASE_URL}/auth/v1`), audience (`authenticated`), expiration, and subject (`sub` -> `User.supabaseUserId`).

- `POST /api/auth/sync-profile` — requires valid Supabase bearer token (`requireSupabaseToken`). Creates or links the MongoDB `User` profile for `supabaseUserId` (blocks `role: 'admin'` self-registration; safely links legacy accounts by verified email while preserving existing roles).
- `GET /api/auth/me` — requires valid Supabase bearer token + synced active MongoDB profile.
- `PATCH /api/auth/profile` — updates allowed profile fields and notification preferences.
- `POST /api/auth/logout` — revokes token `jti` via TTL-indexed `RevokedToken`.
- `POST /api/auth/push-token` — registers mobile/web push token.
- `GET /api/auth/demo-accounts` — lists Supabase Demo Mode account metadata when `ENABLE_DEMO_ACCOUNTS=true` and `NODE_ENV !== 'production'` (never returns passwords).
- To show username/password quick-fill buttons on the web login page, set `VITE_ENABLE_SUPABASE_DEMO=true`. In a non-production environment, set `ENABLE_DEMO_ACCOUNTS=true` and server-only `SUPABASE_SECRET_KEY` in `backend/.env`, then run `npm --prefix backend run seed:demo` followed by `npm --prefix backend run seed:supabase-demo`.
- `GET /api/auth/admin-only` — verifies MongoDB `role === 'admin'` enforcement.

## Products & Marketplace

- `GET /api/products`, `GET /api/products/suppliers`, `GET /api/products/:id`
- `POST /api/products`, `PATCH /api/products/:id`, `DELETE /api/products/:id`, `POST /api/products/upload-image` (Multer `/uploads/products/...`)
- `GET /api/products/:id/reviews`, `POST /api/products/:id/reviews`

## Cart

- `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:id`, `DELETE /api/cart/items/:id`, `DELETE /api/cart`, `POST /api/cart/validate`

## Collective Group Buying

- `GET /api/group-orders`, `GET /api/group-orders/:id`
- `POST /api/group-orders`, `POST /api/group-orders/:id/join`, `POST /api/group-orders/:id/withdraw`, `POST /api/group-orders/:id/cancel`
- `POST /api/group-orders/:id/supplier-action` (`accept` locks price, reserves stock, creates `Order` + `Invoice` + `Delivery`; `reject`; `processing`)

## Orders, Invoices & Deliveries

- `POST /api/orders/checkout`, `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel`, `POST /api/orders/:id/supplier-action`, `GET /api/orders/:id/invoice`
- `GET /api/deliveries`, `GET /api/deliveries/stats` (delivery-partner counts), `GET /api/deliveries/partners`, `POST /api/deliveries/:id/assign`, `POST /api/deliveries/:id/respond`, `PATCH /api/deliveries/:id/status`, `POST /api/deliveries/:id/proof`

## Notifications & Admin

- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`, `PATCH /api/notifications/preferences`
- `GET /api/notifications/disputes`, `POST /api/notifications/disputes`
- `GET /api/admin/overview`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/verify`, `PATCH /api/admin/users/:id/suspend`, `GET /api/admin/products`, `PATCH /api/admin/products/:id/moderate`, `GET /api/admin/orders`, `GET /api/admin/group-orders`, `GET /api/admin/disputes`, `PATCH /api/admin/disputes/:id`, `GET /api/admin/settings`, `PUT /api/admin/settings`

## Scripts

- `npm run seed` — seed real catalog products (`isDemo: false`)
- `npm run seed:demo` — repeatable, isolated demo seed for six role accounts (shopkeeper, supplier, delivery, moderator, admin, and super admin), catalog, orders, groups, deliveries, invoices, payments, reviews, disputes, village hubs, audit history, and notifications (`ENABLE_DEMO_ACCOUNTS=true`, non-production only). Demo usernames are `shopkeeper_demo`, `supplier_demo`, `delivery_demo`, `moderator_demo`, `admin_demo`, and `superadmin_demo`; default passwords are `demo123` except admin and super admin (`admin123`). `DEMO_*_PASSWORD` environment variables can override the defaults.
- `npm run seed:supabase-demo` — provision & link real Supabase Auth demo users (requires server-only `SUPABASE_SECRET_KEY`)
- `npm run create-admin` — securely create an admin profile (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD`)
- `npm run link-admin` — link an existing or new admin account to a Supabase UID (`ADMIN_EMAIL`, `ADMIN_USERNAME`, and `ADMIN_SUPABASE_UID`)
- `npm test` — run backend integration tests (`mongodb-memory-server` + RS256 `jose` JWT verification)

## Role registration

The authenticated Supabase session is the source of the account email and identity. Registration requests cannot choose their role outside the endpoint:

- `POST /api/auth/register/shopkeeper` — username, name, phone, shop name/type, village, district, state, and PIN code
- `POST /api/auth/register/supplier` — username, name, phone, company name/type, business address, village, district, state, and PIN code
- `POST /api/auth/register/delivery` — username, name, phone, vehicle/license details, village, district, state, and PIN code

All three save to the shared MongoDB `users` collection. Supplier and delivery applications remain pending verification. Admin accounts have no public registration endpoint and must be provisioned by an authorized backend operator.
