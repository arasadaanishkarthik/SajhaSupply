# SajhaSupply — Shared Web & Mobile API Contracts

> **Base URLs**: `/api/*` and `/api/v1/*` (both mounted identically on the Express backend)  
> **Response Envelope**: `{ "success": true, "message": "...", "data": <payload> }`  
> **Error Envelope**: `{ "success": false, "message": "...", "code": "OPTIONAL_CODE" }`

---

## 1. Authentication & Authorization Rules

- **Token Types**:
  1. **Supabase JWT** (RS256/ES256 via JWKS or HS256 fallback)
  2. **Local HS256 JWT** (`POST /auth/login`, `POST /auth/username-login`), carrying `sub`, `localUserId`, `role`, `tokenVersion`, and `jti`
- **Session Revocation**:
  - `POST /auth/logout` revokes `jti` in `RevokedToken`.
  - `User.tokenVersion` is incremented on suspension/role/status changes and verified on local JWTs.
- **Canonical Roles & Legacy Aliases**:
  - Canonical: `super_admin`, `admin`, `moderator`, `delivery`, `producer`, `buyer`
  - Aliases: `supplier -> producer`, `shopkeeper -> buyer`

---

## 2. Shared Endpoints Reference

### Auth & Profile (`/api/auth`, `/api/users`)
| Method & Path | Auth / Role | Request Body / Query | Response `data` |
|---|---|---|---|
| `GET /auth/check-username?username=` | Public | `username` | `{ available: boolean }` |
| `POST /auth/login` / `POST /auth/username-login` | Public | `{ identifier/username, password }` | `{ token, user, refreshToken? }` |
| `POST /auth/register/:role` | Supabase JWT | Role-specific profile fields (`address`, `verificationDocumentUrls`, etc.) | `User` |
| `POST /auth/sync-profile` | Supabase JWT | `{ name, username, preferredLanguage }` | `User` |
| `POST /auth/complete-profile` | Supabase JWT | `{ role, name, phone, address, city, district, state, pinCode, verificationDocumentUrls? }` | `User` |
| `POST /auth/onboarding-upload` | Supabase JWT | `multipart/form-data` (`file`) | `{ url }` |
| `GET /auth/me` / `GET /users/me` | `requireAuth` | — | `User` |
| `PATCH /auth/profile` / `PATCH /users/me` | `requireAuth` | `{ name, phone, address, village, preferredLanguage, ... }` | `User` |
| `POST /auth/push-token` | `requireAuth` | `{ token, platform }` | `{ ok: true }` |
| `POST /auth/logout` | `requireAuth` | — | `{ ok: true }` |

### Products, Suppliers, Categories & Reviews (`/api/products`, `/api/categories`)
| Method & Path | Auth / Role | Request Body / Query | Response `data` |
|---|---|---|---|
| `GET /products` | `optionalAuth` | `?mine=true&search=&category=&sort=&supplierId=&inStock=true&limit=` | `Product[]` (`minimumOrderQuantity`, `availableStock`, `bulkTiers`) |
| `GET /products/:id` | `optionalAuth` | — | `Product` |
| `POST /products/upload-image` | `producer`, `admin` (verified) | `multipart/form-data` (`image`) | `{ imageUrl }` |
| `POST /products` | `producer`, `admin` (verified) | `{ name, category, unit, price, wholesalePrice, minimumOrderQuantity, availableStock, lowStockThreshold, image? }` | `Product` |
| `PATCH /products/:id` | `producer`, `admin` (owner) | Partial `Product` fields | `Product` |
| `DELETE /products/:id` | `producer`, `admin` (owner) | — | `{ deleted: true }` |
| `GET /products/suppliers` | `optionalAuth` | — | `User[]` (verified producers) |
| `GET /products/suppliers/:id` | `optionalAuth` | — | `{ producer, products }` |
| `GET /products/:id/reviews` | `optionalAuth` | — | `Review[]` |
| `POST /products/:id/reviews` | `buyer`, `admin` | `{ rating (1-5), comment }` | `Review` |
| `GET /categories` | `optionalAuth` | — | `Category[]` |

### Cart, Orders & Payments (`/api/cart`, `/api/orders`, `/api/payments`)
| Method & Path | Auth / Role | Request Body / Query | Response `data` |
|---|---|---|---|
| `GET /cart` | `requireAuth` + profile | — | `{ items: [{ itemId, productId, name, price, wholesalePrice, quantity, ... }], totalRetailAmount, totalAmount, totalSavings, validForCheckout, issues }` |
| `POST /cart/items` | `requireAuth` + profile | `{ productId, quantity }` | Cart summary |
| `PATCH /cart/items/:id` | `requireAuth` + profile | `{ quantity }` | Cart summary |
| `DELETE /cart/items/:id` | `requireAuth` + profile | — | Cart summary |
| `POST /orders/checkout` (alias `POST /orders`) | `buyer`, `admin` (verified email) | `{ deliveryMode: 'individual' \| 'collection_point', deliveryAddress, paymentMethod }` | `{ orders, invoice, ... }` |
| `GET /orders` | `requireAuth` + profile | `?status=` | `Order[]` |
| `GET /orders/:id/invoice` | Party or `admin` | `?format=html` | HTML string or JSON |
| `POST /orders/:id/cancel` | `buyer`, `admin` | `{ reason? }` | `Order` |
| `PATCH /orders/:id/status` | `producer`, `admin` | `{ status, fulfilledItems?, notes? }` | `Order` |
| `GET /payments` | `requireAuth` + profile | — | `PaymentTransaction[]` |
| `GET /payments/config` | `requireAuth` + profile | — | `{ enabled, keyId }` |
| `POST /payments/create-order` | `buyer`, `admin` | `{ orderId }` | Razorpay order payload |
| `POST /payments/verify` | `buyer`, `admin` | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` | `PaymentTransaction` |

### Group Orders, Enquiries & Collective Selling
| Method & Path | Auth / Role | Request Body / Query | Response `data` |
|---|---|---|---|
| `GET /group-orders` | `optionalAuth` | `?status=&village=&mine=true` | `GroupOrder[]` (`currentQty`, `targetQty`, `deadline`) |
| `POST /group-orders` | `buyer`, `admin` | `{ productId, targetQty, initialQty, village, deadline }` | `GroupOrder` |
| `POST /group-orders/:id/join` | `buyer`, `admin` | `{ quantity }` | `GroupOrder` |
| `POST /group-orders/:id/withdraw` | `buyer` | — | `GroupOrder` |
| `POST /group-orders/:id/cancel` | `buyer`, `admin` | — | `GroupOrder` |
| `POST /group-orders/:id/supplier-action` | `producer`, `admin` | `{ action: 'accept' \| 'reject' \| 'processing' }` | `GroupOrder` |
| `POST /enquiries` | `buyer` | `{ productId, requestedQuantity, proposedPrice?, message? }` | `Enquiry` |
| `GET /enquiries/sent` / `GET /enquiries/received` | `buyer` / `producer` | — | `Enquiry[]` |
| `PATCH /enquiries/:id/respond` | `producer` | `{ action: 'accept' \| 'reject' \| 'revise', revisedPrice?, revisedQuantity?, note? }` | `Enquiry` |
| `POST /enquiries/:id/confirm` | `buyer` | `{}` | `{ enquiry, order }` |
| `PATCH /enquiries/:id/cancel` | `buyer` | — | `Enquiry` |
| `GET /collective-requests` | `optionalAuth` | `?mine=true` | `CollectiveRequest[]` |
| `POST /collective-requests` | `buyer` | `{ productName, requiredQuantity, unit, preferredPrice }` | `CollectiveRequest` |
| `POST /collective-requests/:id/contributions` | `producer` (verified) | `{ offeredQuantity, pricePerUnit }` | `ProducerContribution` |
| `PATCH /collective-requests/contributions/:id` | `buyer` / `producer` | `{ status }` | `ProducerContribution` |

### Deliveries, Notifications, Favourites, Disputes & Support
| Method & Path | Auth / Role | Request Body / Query | Response `data` |
|---|---|---|---|
| `GET /deliveries` | `requireAuth` + profile | `?status=` | `Delivery[]` |
| `GET /deliveries/stats` | `delivery` (verified) | — | `{ pending, inTransit, delivered, total }` |
| `GET /deliveries/partners` | `producer`, `admin` | — | `User[]` |
| `POST /deliveries/:id/assign` | `producer`, `admin` | `{ deliveryPartnerId }` | `Delivery` |
| `POST /deliveries/:id/respond` | `delivery` | `{ action: 'accept' \| 'decline' }` | `Delivery` |
| `PATCH /deliveries/:id/status` | `delivery`, `admin` | `{ status, notes? }` | `Delivery` |
| `POST /deliveries/:id/proof` | `delivery`, `admin` | `multipart/form-data` (`photo`, `notes?`) | `Delivery` |
| `POST /deliveries/:id/verify` | `delivery`, `admin` | `{ code }` | `Delivery` |
| `GET /notifications` | `requireAuth` | — | `{ items: Notification[], unreadCount }` |
| `PATCH /notifications/:id/read` / `read-all` | `requireAuth` | — | `Notification` / `{ updated }` |
| `GET/POST /favourites` & `DELETE /favourites/:targetType/:targetId` | `requireAuth` + profile | `{ targetType, targetId }` | `Favourite[]` / `Favourite` |
| `GET/POST /disputes` | `requireAuth` + profile | `{ orderId, subject, description }` | `Dispute[]` / `Dispute` |
| `GET /support-tickets/mine` & `POST /support-tickets` | `requireAuth` + profile | `{ subject, category, description }` | `SupportTicket[]` / `SupportTicket` |
| `POST /support-tickets/:id/reply` | `requireAuth` + profile | `{ message }` | `SupportTicket` |

### Moderator, Admin & Super Admin (`/api/admin`, `/api/super-admin`)
- `GET /admin/overview`, `GET /admin/reports`, `GET /admin/audit-logs`, `GET /admin/users`, `GET /admin/products`, `GET /admin/orders`, `GET /admin/enquiries`, `GET /admin/group-orders`, `GET /admin/deliveries`
- `PATCH /admin/users/:id/verify` (`{ verificationStatus }`), `PATCH /admin/users/:id/suspend` (`{ isSuspended }`), `PATCH /admin/users/:id/role` (`{ role }`)
- `PATCH /admin/products/:id/moderate` (`{ moderationStatus, reason? }`)
- `GET/POST/PATCH/DELETE /admin/categories`
- `GET/POST /admin/villages`
- `GET/PATCH /admin/disputes/:id` (`{ status, resolutionNote? }`)
- `GET/PATCH /admin/moderation/reports`, `POST /admin/moderation/reports/:id/escalate`
- `GET/PATCH /admin/support-tickets`, `POST /admin/support-tickets/:id/escalate`
- `GET/PUT /admin/settings`
- `GET/POST /super-admin/admins`, `PATCH /super-admin/admins/:id/status`, `PATCH /super-admin/admins/:id/permissions`, `GET /super-admin/analytics`, `GET /super-admin/security`, `PUT /super-admin/settings`
