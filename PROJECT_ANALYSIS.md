# Project Analysis

## Local project baseline

- Existing project is a React 19 single-page application powered by Vite, with Tailwind CSS and custom CSS. It uses React Router's `HashRouter`.
- The app currently has public marketing pages, login/register/forgot-password screens, and protected shopkeeper, supplier, delivery, and admin dashboards.
- Route composition is in `src/App.jsx`; screen implementations are under `src/pages/`; reusable layout/navigation/UI components are under `src/components/`.
- Styling and identity are defined in `src/index.css`, `src/App.css`, `tailwind.config.js`, and custom UI components. Fonts include Inter, Lora, and the local Tempting logo font. Do not modify these for backend/mobile integration.
- Existing marketing imagery is in `public/images/`; product data uses remote Unsplash image URLs.

## Current dependencies

React 19, Vite, React Router, Tailwind, Framer Motion, GSAP, Three.js, Recharts, Lucide, Sonner, and Radix UI utilities. No Flutter or backend directory was present at inspection. No API client or HTTP service was found. The supplied folder has no `.git` directory, so Git status/history and commits are unavailable from this checkout.

## Existing data and workflows

- `src/data/products.js` exports 15 mock FMCG products and 9 catalog categories. Products contain identifiers, names, variants, category, supplier, retail/bulk pricing, minimum bulk quantity, stock, unit, image, ratings, description, and tags.
- Other mock domains are in `src/data/` (users, suppliers, orders, group orders, payments, villages, deliveries, AI insights).
- Login checks hard-coded users from `src/data/users.js`; registration currently follows the demo/local workflow. Auth state persists as `sajha_user` in localStorage.
- Cart state persists as `sajha_cart` in localStorage and is currently shared per browser rather than associated with an authenticated account.
- Product browsing appears on public Explore and the shopkeeper Products tab. Both support category/search/sorting, detail modals, and cart additions. Explore also contains the cart drawer and simulated checkout.
- Public marketing navigation is in `PublicNavbar`; role dashboards use `DashboardLayout` and nested routes.

## Baseline limitations

- There is no backend, MongoDB integration, server API, or frontend API service.
- Authentication, catalog, dashboards, and orders are currently demonstration/mock experiences. Do not describe them as production or persisted server features.
- `README.md` still describes cloning the GitHub repository; local development must use the existing checkout and `npm install`/`npm run dev`.

## Preservation constraint

Keep the existing React presentation, page structure, CSS, navigation, animations, and behavior intact while adding backend connectivity. Any data integration should preserve the existing mock data as an explicit fallback.
