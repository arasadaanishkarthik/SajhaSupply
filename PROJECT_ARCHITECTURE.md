# SajhaSupply Project Summary and Architecture

## 1. Project summary

SajhaSupply (साझा सप्लाई) is a B2B collective-procurement platform connecting rural shopkeepers, wholesale suppliers, delivery partners, and administrators across three synchronized applications:

1. **React 19 + Vite + Tailwind CSS** website using Supabase Auth (`@supabase/supabase-js` PKCE + Google OAuth) backed by the Express/MongoDB API, plus preserved Local Demo Mode backup (`src/data/users.js`).
2. **Node.js + Express + MongoDB** REST API (`backend/`) verifying Supabase JWT access tokens via `jose` JWKS (`${SUPABASE_URL}/auth/v1/.well-known/jwks.json`) and managing MongoDB user profiles (`supabaseUserId`, roles, approval/suspension status), catalog, uploads, carts, collective group orders, orders, invoices, deliveries, notifications, disputes, and admin controls.
3. **Flutter Android** app (`mobile/`) using `supabase_flutter` (PKCE + Google OAuth deep link `io.supabase.sajhasupply://login-callback`), Riverpod, GoRouter, Dio, and `flutter_secure_storage` with unified role-based navigation shells (`Shopkeeper`, `Supplier`, `Delivery Partner`, `Admin`).

## 2. Authentication & Data Flow

```mermaid
flowchart LR
  Web[React + Vite] -->|Sign-in / Google OAuth| Supa[Supabase Auth]
  Mobile[Flutter Android] -->|Sign-in / Google OAuth| Supa
  Web -->|Bearer Supabase JWT| API[Express REST API]
  Mobile -->|Bearer Supabase JWT| API
  API -->|JWKS Verify| Supa
  API -->|supabaseUserId Lookup & Business Data| MongoDB[(MongoDB)]
```

## 3. Dual Demo Modes

1. **Local Demo Mode (Backup)**: Uses preserved `users` and `demoCredentials` in `src/data/users.js` (and local mock fallback in Flutter) for offline UI previews. Local demo sessions never attach backend bearer tokens and cannot invoke protected backend endpoints.
2. **Supabase Demo Mode**: Provisioned via `npm --prefix backend run seed:demo` and `npm --prefix backend run seed:supabase-demo` (non-production only, `ENABLE_DEMO_ACCOUNTS=true`) with `isDemo: true` isolation in MongoDB. Shopkeeper, supplier, delivery, moderator, admin, and super-admin demo accounts authenticate through Supabase; the local preview accounts remain available separately.

## 4. Verification Commands

- **Website**: `npm run lint` and `npm run build`
- **Backend**: `Set-Location backend; npm test` and `node --check src/server.js`
- **Flutter**: `Push-Location mobile; dart format lib test; flutter analyze --no-pub; flutter test --no-pub; flutter build apk --debug --no-pub; Pop-Location`
