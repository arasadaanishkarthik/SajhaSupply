import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/layout/DashboardLayout';
import {
  BarChart3, Package, ShoppingCart, MessageSquare, Truck, Users, Heart, Bell, LifeBuoy, User,
} from 'lucide-react';
import SKOverview from './SKOverview';
import SKProducts from './SKProducts';
import SKCart from './SKCart';
import SKGroupOrders from './SKGroupOrders';
import SKAIInsights from './SKAIInsights';
import SKTracking from './SKTracking';
import SKPayments from './SKPayments';
import SKProfile from './SKProfile';
import EnquiriesPage from '../common/EnquiriesPage';
import CollectiveSellingWorkspace from '../common/CollectiveSellingWorkspace';
import FavouritesPage from '../common/FavouritesPage';
import NotificationsPage from '../common/NotificationsPage';
import SupportTicketsPage from '../common/SupportTicketsPage';

export default function ShopkeeperDashboard() {
  const { t } = useTranslation();
  const tabs = [
    { label: t('tabs.overview', 'Overview'), path: 'overview', icon: BarChart3 },
    { label: t('tabs.exploreMarketplace', 'Explore Marketplace'), path: 'products', icon: Package },
    { label: t('cart.yourCart', 'My Cart'), path: 'cart', icon: ShoppingCart },
    { label: t('groups.collectiveBuying', 'Collective Orders'), path: 'group-orders', icon: Users },
    { label: t('tabs.myEnquiries', 'My Enquiries'), path: 'enquiries', icon: MessageSquare },
    { label: t('tabs.myOrders', 'My Orders'), path: 'tracking', icon: Truck },
    { label: t('tabs.favourites', 'Favourites'), path: 'favourites', icon: Heart },
    { label: t('tabs.notifications', 'Notifications'), path: 'notifications', icon: Bell },
    { label: t('tabs.support', 'Support'), path: 'support', icon: LifeBuoy },
    { label: t('tabs.profileSettings', 'Profile & Settings'), path: 'profile', icon: User },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/shopkeeper">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<SKOverview />} />
        <Route path="products" element={<SKProducts />} />
        <Route path="cart" element={<SKCart />} />
        <Route path="enquiries" element={<EnquiriesPage mode="buyer" />} />
        <Route path="tracking" element={<SKTracking />} />
        <Route path="collective-requirements" element={<CollectiveSellingWorkspace mode="buyer" />} />
        <Route path="group-orders" element={<SKGroupOrders />} />
        <Route path="ai-insights" element={<SKAIInsights />} />
        <Route path="payments" element={<SKPayments />} />
        <Route path="favourites" element={<FavouritesPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="support" element={<SupportTicketsPage />} />
        <Route path="profile" element={<SKProfile />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
