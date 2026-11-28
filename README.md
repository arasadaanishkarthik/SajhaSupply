# SajhaSupply (साझा सप्लाई)
> **Collective Buying. Smarter Living.**  
> *AI-Powered Collective Procurement & Smart Rural Logistics Platform*

---

## 🌐 Live Application
- **Live Demo**: [https://arasadaanishkarthik.github.io/SajhaSupply/](https://arasadaanishkarthik.github.io/SajhaSupply/)
- **GitHub Repository**: [https://github.com/arasadaanishkarthik/SajhaSupply](https://github.com/arasadaanishkarthik/SajhaSupply)

---

## 📖 About SajhaSupply

Rural shopkeepers face high purchase prices and prohibitive logistics fees because they lack individual bargaining power with manufacturers and large distributors.

**SajhaSupply** connects neighboring villages and rural Kirana shopkeepers so they can pool their product requirements into high-volume collective orders. By aggregating demand across village clusters, SajhaSupply unlocks wholesale manufacturer pricing tiers, eliminates intermediary distributor markups, and optimizes delivery routes.

---

## ✨ Key Features

1. **Futuristic 3D Collective Purchasing Simulator**
   - Interactive 3D village network visualization using Three.js / React Three Fiber.
   - Five connected village nodes (Rampur, Shivpur, Anandpur, Lakshmipur, Devgaon) dynamically pooling orders to unlock bulk pricing tiers.
   - Real-time collective savings calculations and interactive 3D product showcase.

2. **Full-Width Moving Photographic Hero**
   - Continuous, smooth photographic slideshow showcasing wholesale farm produce, grains, fruits, and warehouse logistics.

3. **Problem & Solution Interactive Glassmorphism Cards**
   - High-contrast visual cards with hover-reveal breakdown of rural retail challenges and collective volume benefits.

4. **Multi-Role Dashboards**
   - **Shopkeeper Dashboard**: Catalog browsing, 1-click group ordering, delivery tracking, and wallet.
   - **Supplier Dashboard**: Bulk demand orders, price tier management, and batch dispatch.
   - **Delivery / Logistics Dashboard**: Route clustering, load optimization, and real-time status updates.
   - **Admin Command Center**: Village cluster health, procurement analytics, and platform governance.

5. **AI Demand Forecasting & Price Optimization**
   - Seasonal demand predictions to eliminate stockouts during festivals and peak seasons.
   - Cluster route optimization reducing transit freight expenses by 40–60%.

---

## 🛠️ Technology Stack

- **Framework**: React.js 18 + Vite
- **Styling**: Tailwind CSS + Custom Green Glassmorphism Design System
- **3D Graphics & Animations**: Three.js, React Three Fiber, Drei, GSAP, Framer Motion
- **Icons**: Lucide React
- **Analytics & Charts**: Recharts
- **Notifications**: Sonner
- **Typography**: Inter & Lora / Tempting

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- npm or yarn

### Installation
```bash
# Clone the repository
git clone https://github.com/arasadaanishkarthik/SajhaSupply.git

# Navigate to project directory
cd SajhaSupply

# Install dependencies
npm install

# Start development server
npm run dev
```

### Production Build
```bash
npm run build
```

---

## 📄 License
This project is licensed under the MIT License.
---

## Local Phase 1 development (existing checkout)

Do not clone the repository again. Run the React site from this project directory with `npm install` and `npm run dev` (Vite defaults to `http://localhost:5173`). The latest main-branch website uses local demo data for its auth, cart, and catalog flows. The Node API remains available separately for the mobile app and direct API integrations.

### Backend and MongoDB

See [`backend/API.md`](backend/API.md) for the API. In `backend/`, copy `.env.example` to `.env`, set a MongoDB connection string and a long random `JWT_SECRET`, then run `npm install`, `npm run seed`, and `npm run dev`. The seed script reuses `src/data/products.js` and upserts by original product id. Never commit `.env`.

The API listens on port 5000. The retained React API helper defaults to `http://localhost:5000/api`; set `VITE_API_BASE_URL` in a root `.env` to override it when using that helper. The backend CORS allowlist is configured by `CORS_ORIGINS`.

### EmailJS

See [`EMAILJS_SETUP.md`](EMAILJS_SETUP.md) for the two shared templates, environment variables, security boundaries, and delivery test procedure.

### Android app

The Flutter source is in `mobile/`. From that directory run `flutter create --platforms=android .` once to generate Android platform scaffolding, then `flutter pub get` and `flutter run`. The default API URL uses Android emulator host routing (`http://10.0.2.2:5000/api`). For a physical device, use `flutter run --dart-define=API_BASE_URL=http://YOUR_LAPTOP_LAN_IP:5000/api`. For an APK use `flutter build apk --release` and retrieve `build/app/outputs/flutter-apk/app-release.apk`.

Flutter SDK/Android SDK and MongoDB are machine-level prerequisites; this repository does not contain credentials or a configured database URI. The current Flutter feature set connects auth, products, details, cart, and profile routes; do not treat an Android build or MongoDB-backed flow as verified until the local toolchain/database are configured and run.
