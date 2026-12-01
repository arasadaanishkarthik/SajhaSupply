# SajhaSupply — Unified Web & Mobile Platform Roadmap

> **Goal**: Bring both the React website (`src/`) and Flutter mobile app (`mobile/`) to 100% functional parity on the shared Node.js/Express/MongoDB/Socket.IO backend, with zero hardcoded demo data in production flows and verified cross-platform real-time synchronization.

---

## Highest-Priority Gaps (Executive Summary)

1. **Website `apiRequest` Bugs**: 14 newer React pages/components double-unwrap `res.data` and/or double-stringify `body: JSON.stringify(...)`, breaking Enquiries, Collective Selling, Favourites, NotificationsPage, Support Tickets, Producers directory, Moderation Queue, Categories, Audit Logs, and Super Admin.
2. **Mobile API Contract Mismatches (19 Breakages)**: Core mobile flows (`CartItem.fromJson` crash, `Product.moq`, `CompleteProfileScreen`, `placeOrder` `deliveryMode`, `cancelOrder`, `GroupOrders`, `uploadProductImage`, `submitDeliveryPod`, `verifyUser`/`suspendUser`/`moderateProduct`, `reportDispute`/`resolveDispute`, `fetchPaymentTransactions`, `SupplierReviews`) fail against the real backend with `TypeError`, `400/422`, or `404`.
3. **Mobile Real-Time & Web Auto-Refresh**: Mobile has zero Socket.IO or push notification integration; Web Socket.IO only shows toasts without refreshing active views.
4. **Mobile Missing Role Workflows**: Support Tickets, Moderation Reports, Favourites list/remove, Categories management, Buyer Collective Request creation, Producer Delivery assignment & Enquiry counter-offers, Delivery accept/decline & verification code, and Super Admin shell.
5. **Security & Guard Gaps**: Backend `tokenVersion` is never verified in JWT middleware; mobile `GoRouter` never checks `AppUser.isBlocked` and leaves sub-routes unguarded; Web `TwoFactorOtpCard` is client-side simulated.

---

## Phased Execution Plan

### Phase 1 — Backend Hardening & Contract Alignment
- Enforce `tokenVersion` in `signLocalUserToken`, `verifyLocalUserToken`, and `resolveMongoUserFromClaims`.
- Replace strict `req.user.role !== 'admin'` checks in `authController.js`, `disputeController.js`, `paymentController.js`, and `productController.js` with `normalizeRole` / `super_admin`-aware helpers.
- Apply `authLimiter` to `/api/v1/auth` in `app.js`.
- Remove unused `user.isVerified = true` writes in `authController.js` (rely on `verificationStatus`).
- Update `socketService.js` to accept `verifyAnyAuthToken` and emit `order.created` on checkout + `delivery.updated` on delivery changes.
- Verify backend test suite (`npm test` in an environment allowing local loopback `mongodb-memory-server` or configured test URI).

### Phase 2 — Website Bug Fixes (No Redesign)
- Fix all `apiRequest` double-unwrapping (`res.data` -> `res`) and double-stringified `body` calls across:
  - `ProducersPage.jsx`, `ProducerDetailPage.jsx`, `CollectiveSellingPage.jsx`
  - `CollectiveSellingWorkspace.jsx`, `EnquiriesPage.jsx`, `FavouritesPage.jsx`, `NotificationsPage.jsx`, `SupportTicketsPage.jsx`
  - `AdminModerationQueue.jsx`, `AdminCategories.jsx`, `AdminEnquiries.jsx`, `AdminAuditLogs.jsx`, `SuperAdminDashboard.jsx`
- Fix `expectedRole` comparisons in `LoginPage.jsx`, `AuthContext.jsx`, and `SupplierPendingPage.jsx` to use `normalizeRole(...)`.
- Add "Send Enquiry" and "Add to Favourites" actions on `ProductDetailPage.jsx` / `ProducerDetailPage.jsx`.
- Add `delivery` role option to `CompleteProfilePage.jsx` and fix `AdminDashboard.jsx` tab label ("Village Hubs" instead of "Delivery Partners").
- Wire `socket.jsx` to trigger automatic REST refetches / context invalidation on domain events and reconnects.
- Replace or clearly mark client-only `TwoFactorOtpCard.jsx` and hardcoded chart fallbacks so production views never silently show fake data.

### Phase 3 — Mobile API Contracts, Models & Auth/Guard Fixes
- Fix `models.dart` (`CartItem.fromJson`, `CartSummary.fromJson`, `Product.fromJson`, `AppUser.fromJson`) and add typed models for Orders, GroupOrders, Deliveries, Enquiries, CollectiveRequests, Disputes, Notifications, and Hubs.
- Fix all 19 endpoint/payload mismatches in `platform_repository.dart`, `complete_profile_screen.dart`, `supplier_inventory_screen.dart`, `cart_screen.dart`, `group_orders_screen.dart`, `deliveries_screen.dart`, and `admin_monitor_screen.dart`.
- Remove silent `DemoData` fallback on network errors for authenticated real users (show proper `ErrorView` + retry instead).
- Fix `GoRouter.redirect` in `app.dart`: enforce `AppUser.isBlocked`, add role guards to `/add-product`, `/deliveries`, `/cart`, `/orders`, `/groups`, `/collective-selling`, and handle `AuthChangeEvent.passwordRecovery`.
- Remove hardcoded `DemoData.shopkeeperStats` fallback in `HomeScreen` when `orders.isEmpty`.

### Phase 4 — Mobile Feature Parity & UX Upgrade
- **Buyer**: Add Favourites list/remove screen, Support Tickets screen, Collective Request creation & contribution management, Razorpay checkout flow.
- **Producer**: Add `GroupOrdersScreen(supplierMode: true)` to `SupplierShell`/routes, Enquiry `revise` counter-offer UI, Delivery creation & partner assignment UI, Earnings summary.
- **Delivery**: Add Accept/Decline assignment (`POST /deliveries/:id/respond`), Verification Code (`POST /deliveries/:id/verify`), and working POD photo upload (`/proof`).
- **Moderator & Admin**: Add Moderation Reports queue & escalation, Support Tickets queue, Categories management, Village Hub edit/delete, User role assignment, and Platform Settings.
- **Super Admin**: Add dedicated `SuperAdminShell` with admin management, permissions matrix, security view, and global settings.
- **UX Polish**: Add `Form` validation to all modal dialogs, `try/catch` error SnackBars on all mutations, unread notification badge on nav bar, `Semantics` labels, and `flutter analyze` / widget tests.

### Phase 5 — Cross-Platform Real-Time Sync & End-to-End Verification
- Integrate `socket_io_client` in Flutter via a Riverpod `socketServiceProvider` that invalidates affected providers on events and reconnects.
- Wire `POST /api/auth/push-token` for mobile push notifications.
- Run cross-platform E2E verification (Web ↔ Backend ↔ Mobile) across all 6 roles:
  - Buyer places order / enquiry / collective request -> Producer sees real-time update -> Producer dispatches & assigns Delivery -> Delivery updates status & POD -> Buyer & Admin see live status.
  - Moderator/Admin moderates product / verifies user / resolves ticket -> reflected on Web & Mobile immediately.
