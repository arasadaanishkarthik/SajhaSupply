# SajhaSupply — Real-Time & Notification Synchronization Audit

> **Scope**: `backend/src/services/socketService.js`, `backend/src/services/notificationService.js`, `src/lib/socket.jsx`, `mobile/`

---

## 1. Backend Socket.IO & Notification Architecture

### Socket.IO Server (`backend/src/services/socketService.js`)
- **Initialization**: Mounted on the HTTP server in `backend/src/server.js:25` via `initSocket(server, { corsOrigins })`.
- **Authentication (`io.use(...)`)**:
  - Reads JWT from `socket.handshake.auth?.token` or `Authorization: Bearer ...`.
  - Verifies via `verifySupabaseToken(authToken)` and `resolveMongoUserFromClaims(claims)`.
  - **Gap**: Uses `verifySupabaseToken` instead of `verifyAnyAuthToken`, so users authenticated via local HS256 JWT (`POST /api/auth/login` or `POST /api/auth/username-login`) are **rejected** by Socket.IO.
- **Rooms Joined on Connection**:
  - `user:${userId}` (private user room)
  - `role:${canonicalRole}` (role broadcast room)
  - `marketplace` (global marketplace room)
  - *(Note: No `order:${orderId}` rooms are used; order events target `user:${id}` rooms).*

### Emitted Events
| Event | Emitter Helper | Source File & Line | Trigger |
|---|---|---|---|
| `notification.created` | `emitToUser` | `notificationService.js:89` | Any persisted `createNotification()` call |
| `collective.contribution.created` | `emitToUser(buyerId)` | `collectiveController.js:128` | Producer submits contribution to collective request |
| `collective.target.reached` | `emitToUsers([...notifyIds])` | `collectiveController.js:200` | Collective request reaches `requiredQuantity` |
| `enquiry.created` | `emitToUser(supplierUserId)` | `enquiryController.js:66` | Buyer submits new enquiry |
| `enquiry.responded` | `emitToUser(buyerId)` | `enquiryController.js:155` | Producer accepts, rejects, or revises enquiry |
| `order.created` | `emitToUsers([buyerId, producerId])` | `enquiryController.js:270` | Enquiry confirmed into order *(Note: `orderController.js` checkout does not emit `order.created` directly—only `notification.created`)* |
| `order.status.updated` | `emitToUsers([shopkeeperId, supplierUserId])` | `orderController.js:582` | Order status changed by supplier/buyer/admin |
| `product.updated` | `emitMarketplace` | `productController.js:354` | Product updated or availability toggled |

### Notification Persistence (`backend/src/services/notificationService.js`)
- Every `createNotification()` call persists a `Notification` document in MongoDB (respecting `user.notificationPreferences`) **before** emitting `notification.created` over Socket.IO.
- **Missing Real-Time Emitters**:
  - `checkoutCart` / `createOrder` (`orderController.js`) does not emit `order.created` (relies only on `notification.created`).
  - `deliveryController.js` status/assignment/POD updates rely on `notification.created` without a dedicated `delivery.updated` socket event (and `order.status.updated` is not emitted to `deliveryPartnerId`).
  - `adminController.js` user verification/suspension, product moderation, report escalation, and support ticket replies do not emit dedicated socket refresh events.

---

## 2. Website (`src/lib/socket.jsx`) Real-Time Audit

- **Connection**: Connects via `socket.io-client` when `authMode === 'supabase'` using `auth: { token }`.
- **Listeners**: `notification.created`, `enquiry.created`, `enquiry.responded`, `order.created`, `order.status.updated`, `collective.target.reached`.
- **Critical Gap — Toast-Only Updates**:
  - `socket.jsx` only calls `toast.info(...)` / `toast.success(...)`.
  - It **does not** dispatch state updates or trigger REST refetches in active pages (`DashboardNavbar` unread count, `NotificationsPage`, `SKTracking`, `SupplierOrders`, `EnquiriesPage`, `CollectiveSellingWorkspace`). Users must manually reload or switch tabs to see updated statuses.
  - No reconnect handler triggers a catch-up REST refresh (`GET /notifications`, active orders/enquiries).

---

## 3. Flutter Mobile (`mobile/`) Real-Time & Push Audit

- **Socket.IO**: **Completely Missing**. `socket_io_client` is not in `pubspec.yaml`; there is no socket service or Riverpod socket provider.
- **Push Notifications**: **Completely Missing**. No `firebase_messaging` or `flutter_local_notifications`; `POST /api/auth/push-token` is never called by the mobile app.
- **Current Behavior**: Mobile notifications (`NotificationsScreen`) and all dashboards (`HomeScreen`, `OrdersScreen`, `DeliveriesScreen`, `EnquiriesScreen`) are strictly pull-only (initial load + manual pull-to-refresh / `ref.invalidate`).
- **Missing Reconnect Sync**: No lifecycle/connectivity listener refreshes Riverpod providers on app resume or network reconnect.

---

## 4. Target Unified Real-Time Architecture

1. **Backend**:
   - Update `socketService.js` `io.use` to use `verifyAnyAuthToken` (supporting both Supabase and local HS256 JWTs) and enforce `tokenVersion`.
   - Emit `order.created` on cart checkout, `delivery.updated` to `deliveryPartnerId` + `shopkeeperId` + `supplierUserId`, and `moderation.updated` / `ticket.updated` for moderator/admin queues.
2. **Website**:
   - Emit custom window/context events or a shared invalidation bus from `socket.jsx` on socket events and on `socket.on('connect')` reconnect so active views automatically re-fetch from REST.
3. **Mobile**:
   - Add `socket_io_client` + a Riverpod `socketServiceProvider` that connects with the active Bearer token, listens for all domain events + `notification.created`, invalidates relevant Riverpod providers (`notificationsProvider`, `ordersProvider`, `deliveriesProvider`, `productsProvider`, etc.), and triggers a catch-up REST refresh on reconnect/app resume.
   - Wire `POST /api/auth/push-token` when push notifications are enabled.
