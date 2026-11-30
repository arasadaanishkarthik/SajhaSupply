# UI Feature Mapping

| Existing UI/workflow | Current implementation | Phase 1 integration target |
|---|---|---|
| Public marketing shell and pages | `src/App.jsx`, `src/pages/public/`, `PublicNavbar`, `Footer` | Preserve unchanged; mobile can adapt the SajhaSupply palette, typography, logo, and supplied imagery |
| Login and registration | `src/pages/auth/`, `src/context/AuthContext.jsx`, `src/data/users.js` | Same visual flows; use register/login/me API and JWT session |
| Public product catalog | `src/pages/public/ExplorePage.jsx`, `src/data/products.js` | Fetch products/details; retain local mock fallback, filters, sorting, cards, modal, and cart drawer |
| Shopkeeper catalog | `src/pages/shopkeeper/SKProducts.jsx` | Fetch same catalog; preserve category/search/sort/detail/add behavior |
| Cart | `src/context/CartContext.jsx`, Explore cart drawer | Persist against authenticated account via cart API; retain local behavior for unavailable API/guest use |
| Shopkeeper dashboard | `src/pages/shopkeeper/` | Mobile home/catalog/cart/profile map to existing dashboard concepts; other dashboard features are out of Phase 1 mobile scope |
| Supplier, delivery, admin dashboards | `src/pages/{supplier,delivery,admin}/` | Existing website experience remains as-is; models/API should avoid pretending unsupported workflows are live |
| Brand and assets | `src/index.css`, `tailwind.config.js`, `public/images/`, `public/fonts/` | Carry visual tokens/assets into mobile where practical; the Flutter home banner reuses the website market photo; do not revise web styling |

## Flutter screen mapping

| Required mobile screen | Existing reference |
|---|---|
| Splash | SajhaSupply logo, tagline, forest-green identity |
| Login / Registration | Existing auth forms and role-aware account concept |
| Home dashboard | Existing shopkeeper overview/catalog entry points |
| Product listing / details | Explore and Shopkeeper Products catalog |
| Cart | Explore cart drawer and collective order estimate |
| Profile | Shopkeeper Profile and auth account fields |

Product category and property names in the current mock dataset differ from the initial MongoDB schema proposal. API/seed mapping must retain the original display fields (variant, categoryId, unitPrice, bulkPrice, minBulkQty, stock, rating, reviews, tags) where needed by current UI.
