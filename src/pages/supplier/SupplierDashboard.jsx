import { Routes, Route, Navigate } from 'react-router-dom';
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
  const tabs = [
    { label: 'Overview', path: 'overview', icon: BarChart3 },
    { label: 'My Products', path: 'products', icon: Package },
    { label: 'Add Product', path: 'add-product', icon: PlusCircle },
    { label: 'Inventory', path: 'inventory', icon: Boxes },
    { label: 'Buyer Enquiries', path: 'enquiries', icon: MessageSquare },
    { label: 'My Orders', path: 'orders', icon: ShoppingBag },
    { label: 'Collective Selling', path: 'collective-selling', icon: Users },
    { label: 'Insights', path: 'insights', icon: TrendingUp },
    { label: 'Notifications', path: 'notifications', icon: Bell },
    { label: 'Support', path: 'support', icon: LifeBuoy },
    { label: 'Profile & Settings', path: 'profile', icon: User },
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
