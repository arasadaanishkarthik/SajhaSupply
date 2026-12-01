import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/layout/DashboardLayout';
import {
  BarChart3, Package, PlusCircle, Boxes, MessageSquare, ShoppingBag,
  Users, TrendingUp, Bell, LifeBuoy, User,
} from 'lucide-react';
import SupplierOverview from './SupplierOverview';
import SupplierInventory from './SupplierInventory';
import SupplierBulkRequests from './SupplierBulkRequests';
import SupplierOrders from './SupplierOrders';
import SupplierPricing from './SupplierPricing';
import SupplierEarnings from './SupplierEarnings';
import SupplierProfile from './SupplierProfile';
import EnquiriesPage from '../common/EnquiriesPage';
import CollectiveSellingWorkspace from '../common/CollectiveSellingWorkspace';
import NotificationsPage from '../common/NotificationsPage';
import SupportTicketsPage from '../common/SupportTicketsPage';

export default function SupplierDashboard() {
  const { t } = useTranslation();
  const tabs = [
    { label: t('tabs.overview', 'Overview'), path: 'overview', icon: BarChart3 },
    { label: t('tabs.myProducts', 'My Products'), path: 'products', icon: Package },
    { label: t('tabs.addProduct', 'Add Product'), path: 'add-product', icon: PlusCircle },
    { label: t('tabs.inventory', 'Inventory'), path: 'inventory', icon: Boxes },
    { label: t('tabs.buyerEnquiries', 'Buyer Enquiries'), path: 'enquiries', icon: MessageSquare },
    { label: t('supplier.bulkPoolsTab', 'Collective Pools'), path: 'bulk-requests', icon: Users },
    { label: t('supplier.bulkPricingTab', 'Bulk Pricing'), path: 'pricing', icon: TrendingUp },
    { label: t('tabs.myOrders', 'My Orders'), path: 'orders', icon: ShoppingBag },
    { label: t('tabs.collectiveSelling', 'Collective Selling'), path: 'collective-selling', icon: Users },
    { label: t('tabs.insights', 'Insights'), path: 'insights', icon: TrendingUp },
    { label: t('tabs.notifications', 'Notifications'), path: 'notifications', icon: Bell },
    { label: t('tabs.support', 'Support'), path: 'support', icon: LifeBuoy },
    { label: t('tabs.profileSettings', 'Profile & Settings'), path: 'profile', icon: User },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/supplier">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<SupplierOverview />} />
        <Route path="products" element={<SupplierInventory />} />
        <Route path="add-product" element={<SupplierInventory />} />
        <Route path="inventory" element={<SupplierInventory />} />
        <Route path="enquiries" element={<EnquiriesPage mode="producer" />} />
        <Route path="orders" element={<SupplierOrders />} />
        <Route path="collective-selling" element={<CollectiveSellingWorkspace mode="producer" />} />
        <Route path="bulk-requests" element={<SupplierBulkRequests />} />
        <Route path="pricing" element={<SupplierPricing />} />
        <Route path="insights" element={<SupplierEarnings />} />
        <Route path="earnings" element={<SupplierEarnings />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="support" element={<SupportTicketsPage />} />
        <Route path="profile" element={<SupplierProfile />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
