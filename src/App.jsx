import { useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { RealtimeSync } from './lib/socket';
import ProtectedRoute from './components/common/ProtectedRoute';
import PublicNavbar from './components/navigation/PublicNavbar';

// Public Pages
import HomePage from './pages/public/HomePage';
import AboutPage from './pages/public/AboutPage';
import HowItWorksPage from './pages/public/HowItWorksPage';
import FeaturesPage from './pages/public/FeaturesPage';
import ExplorePage from './pages/public/ExplorePage';
import ProductDetailPage from './pages/public/ProductDetailPage';
import ProducersPage from './pages/public/ProducersPage';
import ProducerDetailPage from './pages/public/ProducerDetailPage';
import CollectiveSellingPage from './pages/public/CollectiveSellingPage';
import ContactPage from './pages/public/ContactPage';
import HelpPage from './pages/public/HelpPage';

// Auth
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import VerifyEmailPage from './pages/auth/VerifyEmailPage';
import CompleteProfilePage from './pages/auth/CompleteProfilePage';

// Dashboards
import ShopkeeperDashboard from './pages/shopkeeper/ShopkeeperDashboard';
import SupplierDashboard from './pages/supplier/SupplierDashboard';
import SupplierPendingPage from './pages/supplier/SupplierPendingPage';
import DeliveryDashboard from './pages/delivery/DeliveryDashboard';
import ModeratorDashboard from './pages/moderator/ModeratorDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard';

function PublicLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <PublicNavbar />
      <Outlet />
    </>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <CartProvider>
          <RealtimeSync />
          <Toaster
            position="top-right"
            toastOptions={{
              style: { borderRadius: '12px', fontSize: '14px' },
              success: { style: { background: '#E8F2EA', color: '#174C38', border: '1px solid #C5DFC9' } },
              error: { style: { background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FCA5A5' } },
            }}
          />
          <Routes>
            {/* Public (persistent navbar shell preserves LiquidNavbar physics across pages) */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/how-it-works" element={<HowItWorksPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/products/:id" element={<ProductDetailPage />} />
              <Route path="/producers" element={<ProducersPage />} />
              <Route path="/producers/:id" element={<ProducerDetailPage />} />
              <Route path="/collective-selling" element={<CollectiveSellingPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/help" element={<HelpPage />} />
            </Route>

            {/* Auth */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/login/:role" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/complete-profile" element={<CompleteProfilePage />} />
            <Route path="/supplier/pending-verification" element={<SupplierPendingPage />} />

            {/* Dashboards */}
            <Route
              path="/dashboard/shopkeeper/*"
              element={
                <ProtectedRoute role="buyer">
                  <ShopkeeperDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/buyer/*"
              element={
                <ProtectedRoute role="buyer">
                  <ShopkeeperDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/supplier/*"
              element={
                <ProtectedRoute role="producer">
                  <SupplierDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/producer/*"
              element={
                <ProtectedRoute role="producer">
                  <SupplierDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/delivery/*"
              element={
                <ProtectedRoute role="delivery">
                  <DeliveryDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/moderator/*"
              element={
                <ProtectedRoute roles={['moderator', 'admin', 'super_admin']}>
                  <ModeratorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/admin/*"
              element={
                <ProtectedRoute role="admin">
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/super-admin/*"
              element={
                <ProtectedRoute role="super_admin">
                  <SuperAdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </Router>
  );
}
