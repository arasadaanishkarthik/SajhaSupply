# SajhaSupply — API Integration & Contract Audit

> **Scope**: `backend/src/**`, `src/lib/api.js` + React pages, `mobile/lib/core/api.dart` + `platform_repository.dart` + `models.dart`.

---

## 1. Website (`src/`) API Integration Bugs

`apiRequest()` in `src/lib/api.js` (lines 42–60):
1. Automatically runs `JSON.stringify(body)` when `!formData && body !== undefined`.
2. Automatically unwraps the backend envelope and **returns `result.data` directly**.

Several newer pages violate one or both of these rules:

### A. Double-Stringified `body` (`JSON.stringify(...)` passed to `apiRequest`)
Causes backend Express `express.json()` to parse a JSON string primitive instead of an object, breaking body validators:
- `src/pages/common/CollectiveSellingWorkspace.jsx` (lines 50, 69, 86)
- `src/pages/common/EnquiriesPage.jsx` (lines 35, 47)
- `src/pages/common/SupportTicketsPage.jsx` (line 34)
- `src/pages/admin/AdminModerationQueue.jsx` (lines 44, 57, 70, 83)
- `src/pages/admin/AdminCategories.jsx` (lines 33, 48)
- `src/pages/superadmin/SuperAdminDashboard.jsx` (lines 77, 93)

### B. Double-Unwrapped `res.data` (Reading `res.data` after `apiRequest` already returned `result.data`)
Causes lists/objects to resolve to `undefined` or `[]`:
- `src/pages/public/ProducersPage.jsx` (line 13)
- `src/pages/public/ProducerDetailPage.jsx` (line 13)
- `src/pages/public/CollectiveSellingPage.jsx` (line 12)
- `src/pages/common/CollectiveSellingWorkspace.jsx` (lines 24, 39)
- `src/pages/common/EnquiriesPage.jsx` (line 19)
- `src/pages/common/FavouritesPage.jsx` (line 15)
- `src/pages/common/NotificationsPage.jsx` (line 13 — whereas `DashboardNavbar.jsx` line 39 correctly reads `res?.items`)
- `src/pages/common/SupportTicketsPage.jsx` (line 17)
- `src/pages/admin/AdminModerationQueue.jsx` (lines 15, 18, 21, 24, 27)
- `src/pages/admin/AdminEnquiries.jsx` (line 11)
- `src/pages/admin/AdminCategories.jsx` (line 16)
- `src/pages/admin/AdminAuditLogs.jsx` (line 11)
- `src/pages/superadmin/SuperAdminDashboard.jsx` (lines 17, 62, 156)

### C. Client-Side Simulated 2FA OTP
- `src/components/auth/TwoFactorOtpCard.jsx` generates and verifies a 6-digit OTP purely in browser state (with an "Active Test Code" auto-fill banner). No backend OTP endpoint exists.

---

## 2. Flutter Mobile (`mobile/`) API Contract Mismatches (19 Verified Breakages)

| # | Mobile Location | Mobile Request / Expectation | Actual Backend Contract (`backend/src/`) | Failure Mode |
|---|---|---|---|---|
| 1 | `models.dart:155-212` (`CartItem.fromJson`, `CartSummary.fromJson`) | Expects `productId` as `Map`, `_id` as item ID, `totalRetail`/`totalBulk`/`savings`/`moqIssues`/`qualifiesWholesale` | `cartController.js:39-67` returns `productId` as `String`, `itemId`, `totalRetailAmount`, `totalAmount`, `totalSavings`, `issues`, `validForCheckout` | **`TypeError` crash** on real `/cart` |
| 2 | `models.dart:112-152` (`Product.fromJson`) | Reads `moq` and `supplierId` as `Map` | `Product.js` / `productController.js` uses `minimumOrderQuantity` / `minBulkQty` and `supplierId` as `String` | `p.moq` always defaults to `1` |
| 3 | `models.dart:303-338` (`AppUser.fromJson`) | Reads `verificationDocs`, `businessAddress`, `emailVerified` | `User.js` uses `verificationDocumentUrls`, `address`, `isEmailVerified` | Fields missing on user parse |
| 4 | `complete_profile_screen.dart:216,229` | Sends `businessAddress`, `verificationDocs` | `authRoutes.js:150,163` validates `address`, `verificationDocumentUrls` | **400/422 Validation Error** |
| 5 | `platform_repository.dart:132` (`uploadProductImage`) | `POST /products/$id/image` | `productRoutes.js:44`: `POST /products/upload-image` | **404 Not Found** |
| 6 | `supplier_inventory_screen.dart:344` | Sends `moq`, `stock` | `productRoutes.js`: expects `minimumOrderQuantity`, `availableStock` | Wrong fields ignored/rejected |
| 7 | `platform_repository.dart:141` (`fetchSuppliers`) | `GET /suppliers` | `productRoutes.js:40`: `GET /products/suppliers` | **404 Not Found** |
| 8 | `platform_repository.dart:149,158` (`*SupplierReview*`) | `GET/POST /suppliers/$id/reviews` | `productRoutes.js:85-87`: `GET/POST /products/:id/reviews` | **404 Not Found** |
| 9 | `platform_repository.dart:201`, `cart_screen.dart:22` | `deliveryMode: 'direct' \| 'hub'` | `orderRoutes.js:25`: `'individual' \| 'collection_point'` | **400/422 Validation Error** |
| 10 | `platform_repository.dart:270` (`cancelOrder`) | `PATCH /orders/$id/cancel` | `orderRoutes.js:37`: `POST /orders/:id/cancel` | **404 Not Found** |
| 11 | `platform_repository.dart:298` (`fetchPaymentTransactions`) | `GET /payments/transactions` | `paymentRoutes.js:21`: `GET /payments` | **404 Not Found** |
| 12 | `platform_repository.dart:321` (`reportDispute`) | `{orderId, reason, description}` | `disputeRoutes.js:16`: requires `subject` | **400/422 Validation Error** |
| 13 | `platform_repository.dart:333` (`resolveDispute`) | `PATCH /disputes/$id/resolve` | `adminRoutes.js:171`: `PATCH /admin/disputes/:id` | **404 Not Found** |
| 14 | `platform_repository.dart:396` (`createGroupOrder`) & `group_orders_screen.dart` | Sends `{targetQuantity, initialQuantity, expiresInHours}`, reads `currentQuantity`/`targetQuantity` | `groupOrderRoutes.js:28-31`: requires `{targetQty, initialQty, deadline}` | **400/422** + 0% progress |
| 15 | `platform_repository.dart:413` (`leaveGroupOrder`) | `DELETE /group-orders/$id/leave` | `groupOrderRoutes.js:47`: `POST /group-orders/:id/withdraw` | **404 Not Found** |
| 16 | `platform_repository.dart:417` (`cancelGroupOrder`) | `PATCH /group-orders/$id/cancel` | `groupOrderRoutes.js:48`: `POST /group-orders/:id/cancel` | **404 Not Found** |
| 17 | `platform_repository.dart:421,425` (`confirmGroupOrder`, `assignPartnerToGroup`) | `PATCH /group-orders/$id/confirm`, `POST .../assign-partner` | `groupOrderRoutes.js:51`: `POST /group-orders/:id/supplier-action` (`assign-partner` absent) | **404 Not Found** |
| 18 | `platform_repository.dart:486` (`submitDeliveryPod`) | `POST /deliveries/$id/pod` (field `'pod'`) | `deliveryRoutes.js:59-62`: `POST /deliveries/:id/proof` (field `'photo'`) | **404 Not Found** |
| 19 | `platform_repository.dart:583,587,602` (`verifyUser`, `suspendUser`, `moderateProduct`) | Sends `approve`, `suspend`, `isActive` | `adminRoutes.js:61,67,102`: requires `verificationStatus`, `isSuspended`, `moderationStatus` | **400/422 Validation Error** |

---

## 3. Backend (`backend/`) Security, Auth & Schema Findings

1. **`tokenVersion` Never Enforced**: `adminController.js` and `superAdminController.js` increment `user.tokenVersion` on suspension, role change, or status change, but `signLocalUserToken`, `verifyLocalUserToken`, `requireAuth`, and `resolveMongoUserFromClaims` never embed or verify `tokenVersion`.
2. **Strict `'admin'` String Checks**: `authController.js:1053` (`getProtectedVerificationDoc`), `disputeController.js`, `paymentController.js`, and `productController.js` compare `req.user.role !== 'admin'` instead of checking `normalizeRole(req.user.role)` / `super_admin`.
3. **`/api/v1/auth` Rate Limiting**: `app.js:143` mounts `/api/v1/auth` without the stricter 100-req/15m `authLimiter` applied to `/api/auth`.
4. **Hardcoded Local JWT Fallback**: `middleware/auth.js:13` falls back to `'sajhasupply-local-dev-secret'` if `JWT_SECRET` and `SUPABASE_JWT_SECRET` are unset.
5. **Dual Profile Storage**: `User.js` stores flat fields (`shopName`, `company`, `vehicleType`), embedded sub-schemas (`businessProfile`, `supplierProfile`, `deliveryProfile`), and separate collections (`BuyerProfile`, `ProducerProfile`, `DeliveryProfile`).
6. **`User.isVerified` Property Write**: `authController.js:228,278` sets `user.isVerified = true` on the Mongoose document, which is not a schema field in `User.js` (only `verificationStatus` is persisted).
7. **Test Suite Execution**: Running `npm test` in `backend/` failed in `startTestDb()` (`tests/helpers/testDb.js:27`) across all 13 suites (36 tests cancelled, 0 passed) due to `MongooseServerSelectionError: connect EACCES 127.0.0.1:<port>` in this environment's loopback sandbox.
