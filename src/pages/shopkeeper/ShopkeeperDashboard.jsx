import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import {
  BarChart3, Package, MessageSquare, Truck, Users, Heart, Bell, LifeBuoy, User,
} from 'lucide-react';
import SKOverview from './SKOverview';
import SKProducts from './SKProducts';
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
  const tabs = [
    { label: 'Overview', path: 'overview', icon: BarChart3 },
    { label: 'Explore Marketplace', path: 'products', icon: Package },
    { label: 'My Enquiries', path: 'enquiries', icon: MessageSquare },
    { label: 'My Orders', path: 'tracking', icon: Truck },
    { label: 'Collective Requirements', path: 'collective-requirements', icon: Users },
    { label: 'Favourites', path: 'favourites', icon: Heart },
    { label: 'Notifications', path: 'notifications', icon: Bell },
    { label: 'Support', path: 'support', icon: LifeBuoy },
    { label: 'Profile & Settings', path: 'profile', icon: User },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/shopkeeper">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<SKOverview />} />
        <Route path="products" element={<SKProducts />} />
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
