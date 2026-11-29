import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { BarChart3, Package, Inbox, ShoppingBag, DollarSign, TrendingUp, User } from 'lucide-react';
import SupplierOverview from './SupplierOverview';
import SupplierInventory from './SupplierInventory';
import SupplierBulkRequests from './SupplierBulkRequests';
import SupplierOrders from './SupplierOrders';
import SupplierPricing from './SupplierPricing';
import SupplierEarnings from './SupplierEarnings';
import SupplierProfile from './SupplierProfile';

export default function SupplierDashboard() {
  const { t } = useTranslation();
  const tabs = [
    { label: t('nav.myDashboard'), path: 'overview', icon: BarChart3 },
    { label: t('marketplace.stockAvailable'), path: 'inventory', icon: Package },
    { label: t('groups.collectiveBuying'), path: 'bulk-requests', icon: Inbox },
    { label: t('orders.orderHistory'), path: 'orders', icon: ShoppingBag },
    { label: t('marketplace.bulkTiers'), path: 'pricing', icon: DollarSign },
    { label: t('orders.paymentStatus'), path: 'earnings', icon: TrendingUp },
    { label: t('nav.myProfile'), path: 'profile', icon: User },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/supplier">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<SupplierOverview />} />
        <Route path="inventory" element={<SupplierInventory />} />
        <Route path="bulk-requests" element={<SupplierBulkRequests />} />
        <Route path="orders" element={<SupplierOrders />} />
        <Route path="pricing" element={<SupplierPricing />} />
        <Route path="earnings" element={<SupplierEarnings />} />
        <Route path="profile" element={<SupplierProfile />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
