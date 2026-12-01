import { useCallback, useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import DashboardLayout from '../../components/layout/DashboardLayout';
import {
  BarChart3, UserCog, KeyRound, Settings, LineChart, FileText, Shield, Plus,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import AdminSettings from '../admin/AdminSettings';
import AdminAuditLogs from '../admin/AdminAuditLogs';

function SuperAdminOverview() {
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    apiRequest('/super-admin/analytics')
      .then((res) => setAnalytics(res?.data || res))
      .catch(() => setAnalytics(null));
  }, []);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <h1 className="text-xl font-bold text-[#17251F]">Super Admin Platform Overview</h1>
        <p className="text-xs text-[#64746B] mt-1">
          Full authority over admin accounts, role permissions, global settings, and security logs.
        </p>
      </div>
      {analytics && (
        <div className="grid sm:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="text-xs text-[#64746B]">Total Users</div>
            <div className="text-2xl font-bold text-[#31572C] mt-1">{analytics.totalUsers}</div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="text-xs text-[#64746B]">Total Products</div>
            <div className="text-2xl font-bold text-[#31572C] mt-1">{analytics.totalProducts}</div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="text-xs text-[#64746B]">Total Orders</div>
            <div className="text-2xl font-bold text-[#31572C] mt-1">{analytics.totalOrders}</div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="text-xs text-[#64746B]">Total GMV</div>
            <div className="text-2xl font-bold text-[#31572C] mt-1">₹{analytics.totalGMV}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminManagementPage() {
  const [admins, setAdmins] = useState([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('admin');

  const load = useCallback(async () => {
    try {
      const res = await apiRequest('/super-admin/admins');
      setAdmins(Array.isArray(res) ? res : res?.data || []);
    } catch {
      setAdmins([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/super-admin/admins', {
        method: 'POST',
        body: { name, email, role },
      });
      toast.success('Administrative account created');
      setName('');
      setEmail('');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to create account');
    }
  };

  const toggleStatus = async (admin) => {
    const next = admin.isSuspended ? 'active' : 'suspended';
    try {
      await apiRequest(`/super-admin/admins/${admin.id}/status`, {
        method: 'PATCH',
        body: { accountStatus: next },
      });
      toast.success(`Account set to ${next}`);
      load();
    } catch (err) {
      toast.error(err.message || 'Update failed');
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-[#17251F]">Admin & Moderator Management</h1>
      <form onSubmit={create} className="bg-white rounded-2xl border border-gray-200 p-4 grid sm:grid-cols-4 gap-3">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full Name"
          className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
        />
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
        />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white">
          <option value="admin">Admin</option>
          <option value="moderator">Moderator</option>
        </select>
        <button type="submit" className="inline-flex items-center justify-center gap-1.5 bg-[#31572C] text-white text-xs font-bold px-4 py-2 rounded-xl">
          <Plus className="w-4 h-4" /> Create Account
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
        {admins.map((a) => (
          <div key={a.id} className="p-4 flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-sm text-[#17251F]">{a.name}</div>
              <div className="text-xs text-[#64746B]">{a.email} · {a.canonicalRole || a.role}</div>
            </div>
            <button
              type="button"
              onClick={() => toggleStatus(a)}
              className={`text-xs font-bold px-3 py-1.5 rounded-xl ${a.isSuspended ? 'bg-red-50 text-red-700' : 'bg-[#ECF39E] text-[#31572C]'}`}
            >
              {a.isSuspended ? 'Suspended (Reactivate)' : 'Active (Suspend)'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function SecurityOverviewPage() {
  const [sec, setSec] = useState(null);

  useEffect(() => {
    apiRequest('/super-admin/security')
      .then((res) => setSec(res?.data || res))
      .catch(() => setSec(null));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-[#17251F]">Security & Access Monitoring</h1>
      {sec && (
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="text-xs text-[#64746B]">Suspended Users</div>
            <div className="text-2xl font-bold text-red-700 mt-1">{sec.suspendedUsers}</div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="text-xs text-[#64746B]">Pending Verifications</div>
            <div className="text-2xl font-bold text-amber-700 mt-1">{sec.pendingVerificationUsers}</div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="text-xs text-[#64746B]">Revoked Tokens</div>
            <div className="text-2xl font-bold text-[#31572C] mt-1">{sec.revokedTokens}</div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SuperAdminDashboard() {
  const tabs = [
    { label: 'Platform Overview', path: 'overview', icon: BarChart3 },
    { label: 'Admin Management', path: 'admins', icon: UserCog },
    { label: 'Role & Permissions', path: 'permissions', icon: KeyRound },
    { label: 'Platform Config', path: 'settings', icon: Settings },
    { label: 'Global Analytics', path: 'analytics', icon: LineChart },
    { label: 'Audit Logs', path: 'audit-logs', icon: FileText },
    { label: 'Security & System', path: 'security', icon: Shield },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/super-admin">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<SuperAdminOverview />} />
        <Route path="admins" element={<AdminManagementPage />} />
        <Route path="permissions" element={<AdminManagementPage />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="analytics" element={<SuperAdminOverview />} />
        <Route path="audit-logs" element={<AdminAuditLogs />} />
        <Route path="security" element={<SecurityOverviewPage />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </DashboardLayout>
  );
}

