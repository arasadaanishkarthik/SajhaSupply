# SajhaSupply — Flutter Mobile UX & Architecture Audit

> **Scope**: `mobile/pubspec.yaml`, `mobile/lib/**`, `mobile/android/app/src/main/AndroidManifest.xml`

---

## 1. Design System & Visual Consistency

### Strengths
- **Cohesive Palette (`lib/core/theme/app_colors.dart`)**: Consistent "Grass & Forest" rural marketplace theme (`forest = #31572C`, `grass = #4F7730`, `softLime = #ECF39E`, `warmWhite = #FAF9F5`, `ink = #132A13`), with semantic status tokens (`success`, `warning`, `error`, `info`) and dedicated role badge colors.
- **Spacing & Typography (`app_spacing.dart`, `app_typography.dart`, `app_theme.dart`)**: Consistent spacing scale (`4..32`), border radii (`8/12/16`), and Material 3 theme with `Noto Sans Telugu` and `Noto Sans Devanagari` font fallbacks for `en`, `hi`, and `te` locales.
- **Reusable Primitives (`lib/core/widgets.dart`)**: `StatusBadge`, `StatTile`, `ErrorView`, `EmptyView`, `showConfirmDialog`, and `LanguagePickerButton` provide a uniform baseline.

### UX & Visual Gaps
1. **No Unified App Shell Header / Notification Badge**: `NavigationBar` shells (`role_shells.dart`) use `IndexedStack` across 4–5 tabs, but unread notification counts are not badged on the Notifications tab or app bar.
2. **Inconsistent Form Validation**:
   - `AuthScreen` and `CompleteProfileScreen` use `Form` + `GlobalKey<FormState>` validators.
   - Modal dialogs in `OrdersScreen`, `GroupOrdersScreen`, `CollectiveSellingScreen`, `SupplierInventoryScreen`, `DeliveriesScreen`, `ProfileScreen`, and `AdminMonitorScreen` use raw `TextField`s with no validation—allowing empty names, invalid quantities, or negative prices to be submitted.
3. **Silent / Uncaught Mutation Failures**:
   - `OrdersScreen` (cancel, dispute) and `AdminMonitorScreen` (`verifyUser`, `suspendUser`, `moderateProduct`, `createVillageHub`, `resolveDispute`) do not wrap mutations in `try/catch` with user-facing `SnackBar` errors.
   - `PlatformRepository` silently swallows network errors and returns `DemoData.*` (`_isOfflineError`), which can mislead authenticated users into seeing fake demo records when offline or when a request fails.
4. **Hardcoded Demo Data in Production Views**:
   - `HomeScreen` (`home_screen.dart:238-375`) displays `DemoData.shopkeeperStats` (with `*` markers) and `DemoData.procurementTips` whenever `orders.isEmpty`—even for real authenticated buyers.
   - `GroupOrdersScreen` defaults the village field to `'Rampur'`.
5. **Accessibility**:
   - Product images, hero cards, and custom `InkWell` tiles lack `Semantics` labels for screen readers.
6. **HTML Invoice Rendering**:
   - `OrdersScreen` fetches HTML invoices and strips tags via RegExp into plain text rather than rendering formatted HTML or PDF.

---

## 2. Navigation, Routing & Role Guards (`lib/app.dart`)

### Current Structure
- `GoRouter` with `initialLocation: '/splash'` and `_RouterNotifier` listening to `currentUserProvider`.
- 6 role shells in `lib/features/shells/role_shells.dart`:
  - `ShopkeeperShell` (`/shopkeeper`): Home, Explore, Enquiries, Orders, Profile
  - `SupplierShell` (`/supplier`): Home, Products, Enquiries, Orders, Profile
  - `DeliveryShell` (`/delivery`): Deliveries, History, Notifications, Profile
  - `AdminShell` (`/admin`): Overview, Users, Moderation, Reports, Profile
  - `ModeratorShell` (`/moderator`): Overview, Moderation, Reports, Profile

### Critical Navigation & Guard Gaps
1. **`AppUser.isBlocked` Never Checked**: Suspended or rejected users (`models.dart:291-294`) are never blocked by `GoRouter.redirect` or `routeForUser`; they are routed into their role shell.
2. **Unguarded Sub-Routes**: `/add-product`, `/deliveries`, `/cart`, `/orders`, `/groups`, `/collective-selling` have no role checks in `GoRouter.redirect`. Any authenticated user can navigate to `/add-product` or `/deliveries` directly.
3. **Missing `super_admin` Shell & Route**: `super_admin` is aliased to `/admin` (`AdminShell`) with no Super Admin management, permissions, or global settings screens.
4. **Supplier Missing Group Orders Tab**: `GroupOrdersScreen(supplierMode: true)` exists as a widget parameter, but is not reachable from `SupplierShell` or any route.
5. **Deep Link `passwordRecovery` Unhandled**: `AndroidManifest.xml` registers `io.supabase.sajhasupply://login-callback`, and `app.dart` listens to `signedIn`/`signedOut`, but `AuthChangeEvent.passwordRecovery` has no handler or reset-password screen.

---

## 3. State Management & Data Architecture Gaps

- **Mixed State Patterns**: Most features use `FutureProvider` + `ref.invalidate(...)`, but `EnquiriesScreen`, `CollectiveSellingScreen`, and `ProductDetailScreen` bypass Riverpod repositories and call `ref.read(dioProvider)` directly inside `StatefulWidget` (`setState` / `FutureBuilder`), preventing shared cache invalidation across tabs.
- **Untyped `Map<String, dynamic>` Models**: Only `AppUser`, `Product`, `CartItem`, and `CartSummary` have typed Dart classes (`models.dart`). Orders, GroupOrders, Deliveries, Enquiries, CollectiveRequests, Disputes, Notifications, VillageHubs, and AuditLogs are all untyped maps.
- **Missing Real-Time & Push Infrastructure**:
  - `socket_io_client` is not in `pubspec.yaml`.
  - No `firebase_messaging` or `flutter_local_notifications`; `POST /api/auth/push-token` is never called.
- **Unused Dependencies & Dead Code**:
  - `pubspec.yaml` includes `material_ui` and `url_launcher`, neither of which is imported.
  - `PlatformRepository` defines `fetchSuppliers`, `fetchOrderDetail`, `createPaymentOrder`, `fetchAdminGroups`, `fetchAdminOrders`, `updateVillageHub`, `deleteVillageHub`, `assignPartnerToGroup`, and `AuthRepository` defines `updatePassword`, none of which are wired to UI.

---

## 4. Missing Mobile Capabilities (Parity Gaps vs Website)

1. **Support Tickets** (`/support-tickets/mine`, `/admin/support-tickets`) — completely missing.
2. **Moderation Reports Queue** (`/admin/moderation/reports`, escalation) — completely missing for Moderators & Admins.
3. **Favourites List & Remove** (`GET /favourites`, `DELETE /favourites/:targetType/:targetId`) — can only add from `ProductDetailScreen`, no list/remove screen.
4. **Categories Management** (`/admin/categories`) — missing.
5. **Collective Request Creation (Buyer)** & **Contribution Accept/Reject** — missing.
6. **Enquiry Counter-Offer (`revise`)** for Producers — missing.
7. **Delivery Partner Assignment (Producer/Admin)** & **Accept/Decline + Verification Code (Delivery)** — missing.
8. **Online Payment (Razorpay) Checkout Flow** — missing.
9. **Super Admin Management, Role/Permission Assignment & Platform Settings** — missing.
10. **Profile Photo Upload & In-App Password Change** — missing.
