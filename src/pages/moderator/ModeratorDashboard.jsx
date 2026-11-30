import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { BarChart3, ShieldAlert, UserX, LifeBuoy, AlertTriangle, Bell, User } from 'lucide-react';
import AdminModerationQueue from '../admin/AdminModerationQueue';
import NotificationsPage from '../common/NotificationsPage';
import AdminProfile from '../admin/AdminProfile';

function ModeratorOverview() {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <h1 className="text-xl font-bold text-[#17251F]">Moderator & Support Workspace</h1>
        <p className="text-xs text-[#64746B] mt-1">
          Review reported listings and users, respond to support tickets, and escalate serious cases to Admin.
        </p>
      </div>
      <AdminModerationQueue mode="reports" />
    </div>
  );
}

export default function ModeratorDashboard() {
  const tabs = [
    { label: 'Dashboard', path: 'overview', icon: BarChart3 },
    { label: 'Reported Listings', path: 'reported-listings', icon: ShieldAlert },
    { label: 'Reported Users', path: 'reported-users', icon: UserX },
    { label: 'Support Tickets', path: 'support-tickets', icon: LifeBuoy },
    { label: 'Escalations', path: 'escalations', icon: AlertTriangle },
    { label: 'Notifications', path: 'notifications', icon: Bell },
    { label: 'Profile', path: 'profile', icon: User },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/moderator">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<ModeratorOverview />} />
        <Route path="reported-listings" element={<AdminModerationQueue mode="products" />} />
        <Route path="reported-users" element={<AdminModerationQueue mode="reported-users" />} />
        <Route path="support-tickets" element={<AdminModerationQueue mode="support" />} />
        <Route path="escalations" element={<AdminModerationQueue mode="escalations" />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<AdminProfile />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </DashboardLayout>
  );
}

