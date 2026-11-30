import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import {
  BarChart3, Users, Building2, ShieldCheck, Tags, MessageSquare,
  ShoppingBag, Layers, Truck, LineChart, LifeBuoy, FileText,
} from 'lucide-react';
import AdminOverview from './AdminOverview';
import AdminUsers from './AdminUsers';
import AdminSuppliers from './AdminSuppliers';
import AdminOrders from './AdminOrders';
import AdminVillages from './AdminVillages';
import AdminAnalytics from './AdminAnalytics';
import AdminSettings from './AdminSettings';
import AdminProfile from './AdminProfile';
import AdminCategories from './AdminCategories';
import AdminModerationQueue from './AdminModerationQueue';
import AdminEnquiries from './AdminEnquiries';
import AdminAuditLogs from './AdminAuditLogs';
import CollectiveSellingWorkspace from '../common/CollectiveSellingWorkspace';

export default function AdminDashboard() {
  const tabs = [
    { label: 'Overview', path: 'overview', icon: BarChart3 },
    { label: 'Users', path: 'users', icon: Users },
    { label: 'Producer Verification', path: 'suppliers', icon: Building2 },
    { label: 'Product Moderation', path: 'moderation', icon: ShieldCheck },
    { label: 'Categories', path: 'categories', icon: Tags },
    { label: 'Enquiries', path: 'enquiries', icon: MessageSquare },
    { label: 'Orders', path: 'orders', icon: ShoppingBag },
    { label: 'Collective Selling', path: 'collective-selling', icon: Layers },
    { label: 'Delivery Partners', path: 'villages', icon: Truck },
    { label: 'Reports', path: 'analytics', icon: LineChart },
    { label: 'Support', path: 'support', icon: LifeBuoy },
    { label: 'Audit Logs', path: 'audit-logs', icon: FileText },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/admin">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<AdminOverview />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="suppliers" element={<AdminSuppliers />} />
        <Route path="moderation" element={<AdminModerationQueue mode="products" />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="enquiries" element={<AdminEnquiries />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="collective-selling" element={<CollectiveSellingWorkspace mode="buyer" />} />
        <Route path="villages" element={<AdminVillages />} />
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route path="support" element={<AdminModerationQueue mode="support" />} />
        <Route path="audit-logs" element={<AdminAuditLogs />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="profile" element={<AdminProfile />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
