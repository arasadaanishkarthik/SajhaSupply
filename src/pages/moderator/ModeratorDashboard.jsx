import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { BarChart3, ShieldAlert, UserX, LifeBuoy, AlertTriangle, Bell, User } from 'lucide-react';
import AdminModerationQueue from '../admin/AdminModerationQueue';
import NotificationsPage from '../common/NotificationsPage';
import AdminProfile from '../admin/AdminProfile';

function ModeratorOverview() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <h1 className="text-xl font-bold text-[#17251F]">{t('moderator.workspaceTitle', 'Moderator & Support Workspace')}</h1>
        <p className="text-xs text-[#64746B] mt-1">
          {t('moderator.workspaceDesc', 'Review reported listings and users, respond to support tickets, and escalate serious cases to Admin.')}
        </p>
      </div>
      <AdminModerationQueue mode="reports" />
    </div>
  );
}

export default function ModeratorDashboard() {
  const { t } = useTranslation();
  const tabs = [
    { label: t('tabs.dashboard', 'Dashboard'), path: 'overview', icon: BarChart3 },
    { label: t('tabs.reportedListings', 'Reported Listings'), path: 'reported-listings', icon: ShieldAlert },
    { label: t('tabs.reportedUsers', 'Reported Users'), path: 'reported-users', icon: UserX },
    { label: t('tabs.supportTickets', 'Support Tickets'), path: 'support-tickets', icon: LifeBuoy },
    { label: t('tabs.escalations', 'Escalations'), path: 'escalations', icon: AlertTriangle },
    { label: t('tabs.notifications', 'Notifications'), path: 'notifications', icon: Bell },
    { label: t('tabs.profile', 'Profile'), path: 'profile', icon: User },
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

