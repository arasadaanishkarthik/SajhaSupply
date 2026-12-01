import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { BarChart3, Truck, Navigation, History, Bell, LifeBuoy, User } from 'lucide-react';
import DeliveryOverview from './DeliveryOverview';
import DeliveryAssigned from './DeliveryAssigned';
import DeliveryRoutes from './DeliveryRoutes';
import DeliveryHistory from './DeliveryHistory';
import DeliveryProfile from './DeliveryProfile';
import NotificationsPage from '../common/NotificationsPage';
import SupportTicketsPage from '../common/SupportTicketsPage';

export default function DeliveryDashboard() {
  const { t } = useTranslation();
  const tabs = [
    { label: t('tabs.dashboard', 'Dashboard'), path: 'overview', icon: BarChart3 },
    { label: t('tabs.assignedDeliveries', 'Assigned Deliveries'), path: 'assigned', icon: Truck },
    { label: t('tabs.routes', 'Routes'), path: 'routes', icon: Navigation },
    { label: t('tabs.deliveryHistory', 'Delivery History'), path: 'history', icon: History },
    { label: t('tabs.notifications', 'Notifications'), path: 'notifications', icon: Bell },
    { label: t('tabs.support', 'Support'), path: 'support', icon: LifeBuoy },
    { label: t('tabs.profile', 'Profile'), path: 'profile', icon: User },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/delivery">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<DeliveryOverview />} />
        <Route path="assigned" element={<DeliveryAssigned />} />
        <Route path="routes" element={<DeliveryRoutes />} />
        <Route path="history" element={<DeliveryHistory />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="support" element={<SupportTicketsPage />} />
        <Route path="profile" element={<DeliveryProfile />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
