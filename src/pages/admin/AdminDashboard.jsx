import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { BarChart3, Users, Building2, ShoppingBag, MapPin, LineChart, Settings, User } from 'lucide-react';
import AdminOverview from './AdminOverview';
import AdminUsers from './AdminUsers';
import AdminSuppliers from './AdminSuppliers';
import AdminOrders from './AdminOrders';
import AdminVillages from './AdminVillages';
import AdminAnalytics from './AdminAnalytics';
import AdminSettings from './AdminSettings';
import AdminProfile from './AdminProfile';

export default function AdminDashboard() {
  const { t } = useTranslation();
  const tabs = [
    { label: t('admin.adminOverview'), path: 'overview', icon: BarChart3 },
    { label: t('admin.userManagement'), path: 'users', icon: Users },
    { label: t('admin.supplierVerification'), path: 'suppliers', icon: Building2 },
    { label: t('admin.orderMonitoring'), path: 'orders', icon: ShoppingBag },
    { label: t('admin.villageHubs'), path: 'villages', icon: MapPin },
    { label: t('admin.analyticsReports'), path: 'analytics', icon: LineChart },
    { label: t('admin.platformSettings'), path: 'settings', icon: Settings },
    { label: t('nav.myProfile'), path: 'profile', icon: User },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/admin">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<AdminOverview />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="suppliers" element={<AdminSuppliers />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="villages" element={<AdminVillages />} />
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="profile" element={<AdminProfile />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
