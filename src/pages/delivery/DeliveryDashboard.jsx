import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { BarChart3, Truck, Navigation, History, User } from 'lucide-react';
import DeliveryOverview from './DeliveryOverview';
import DeliveryAssigned from './DeliveryAssigned';
import DeliveryRoutes from './DeliveryRoutes';
import DeliveryHistory from './DeliveryHistory';
import DeliveryProfile from './DeliveryProfile';

export default function DeliveryDashboard() {
  const { t } = useTranslation();
  const tabs = [
    { label: t('nav.myDashboard'), path: 'overview', icon: BarChart3 },
    { label: t('delivery.assignedDeliveries'), path: 'assigned', icon: Truck },
    { label: 'Routes', path: 'routes', icon: Navigation },
    { label: t('delivery.deliveryHistory'), path: 'history', icon: History },
    { label: t('nav.myProfile'), path: 'profile', icon: User },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/delivery">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<DeliveryOverview />} />
        <Route path="assigned" element={<DeliveryAssigned />} />
        <Route path="routes" element={<DeliveryRoutes />} />
        <Route path="history" element={<DeliveryHistory />} />
        <Route path="profile" element={<DeliveryProfile />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
