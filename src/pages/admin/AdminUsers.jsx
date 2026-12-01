import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { users as seedUsers } from '../../data/users';
import { toast } from 'sonner';

const DEMO_USERS_KEY = 'sajha_demo_users_v1';

const getDemoUsers = () => {
  try {
    const raw = localStorage.getItem(DEMO_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch { /* ignore */ }
  const normalized = seedUsers.map((u) => ({
    ...u,
    verificationStatus: u.verificationStatus || (u.isVerified ? 'verified' : 'pending'),
    isSuspended: Boolean(u.isSuspended),
  }));
  try { localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(normalized)); } catch { /* ignore */ }
  return normalized;
};

export default function AdminUsers() {
  const { t } = useTranslation();
  const [userList, setUserList] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadLocal = useCallback(() => {
    const q = search.trim().toLowerCase();
    const list = getDemoUsers().filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (q) {
        const hay = `${u.name} ${u.email} ${u.village || ''} ${u.location || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    setUserList(list);
  }, [roleFilter, search]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    if (isLocalDemoActive()) {
      loadLocal();
      setLoading(false);
      return;
    }
    try {
      const qs = new URLSearchParams();
      if (roleFilter !== 'all') qs.set('role', roleFilter);
      if (search.trim()) qs.set('search', search.trim());
      const data = await apiRequest(`/admin/users?${qs.toString()}`);
      setUserList(Array.isArray(data) ? data : []);
    } catch (err) {
      if (isApiUnavailable(err)) {
        loadLocal();
      } else {
        toast.error(err.message || 'Could not load users');
      }
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search, loadLocal]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const updateDemoUser = (id, patch) => {
    const all = getDemoUsers().map((u) => (u.id === id ? { ...u, ...patch } : u));
    try { localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(all)); } catch { /* ignore */ }
    loadLocal();
  };

  const toggleVerify = async (u) => {
    const next = u.verificationStatus === 'verified' ? 'rejected' : 'verified';
    if (isLocalDemoActive()) {
      updateDemoUser(u.id, { verificationStatus: next });
      toast.success(`Verification updated to ${next}`);
      return;
    }
    try {
      await apiRequest(`/admin/users/${u.id}/verify`, { method: 'PATCH', body: { verificationStatus: next } });
      toast.success(`Verification updated to ${next}`);
      loadUsers();
    } catch (err) {
      if (isApiUnavailable(err)) {
        updateDemoUser(u.id, { verificationStatus: next });
        toast.success(`Verification updated to ${next}`);
      } else {
        toast.error(err.message || 'Update failed');
      }
    }
  };

  const toggleSuspend = async (u) => {
    if (isLocalDemoActive()) {
      updateDemoUser(u.id, { isSuspended: !u.isSuspended });
      toast.success(u.isSuspended ? 'Account reactivated' : 'Account suspended');
      return;
    }
    try {
      await apiRequest(`/admin/users/${u.id}/suspend`, {
        method: 'PATCH',
        body: { isSuspended: !u.isSuspended, reason: !u.isSuspended ? 'Suspended by administrator' : '' },
      });
      toast.success(u.isSuspended ? 'Account reactivated' : 'Account suspended');
      loadUsers();
    } catch (err) {
      if (isApiUnavailable(err)) {
        updateDemoUser(u.id, { isSuspended: !u.isSuspended });
        toast.success(u.isSuspended ? 'Account reactivated' : 'Account suspended');
      } else {
        toast.error(err.message || 'Action failed');
      }
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{t('admin.userManagementTitle', 'User Management & Verification')}</h2>
        <p className="text-sm text-gray-500">{t('admin.userManagementSub', 'Approve suppliers/delivery partners and manage account suspension')}</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            className="input pl-10"
            placeholder={t('admin.searchUsersPlaceholder', 'Search by name, email, or village...')}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        </div>
        <select className="input sm:w-48" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          <option value="all">{t('admin.allRoles', 'All Roles')}</option>
          <option value="shopkeeper">{t('admin.shopkeepersCount', 'Shopkeepers')}</option>
          <option value="supplier">{t('admin.suppliersCount', 'Suppliers')}</option>
          <option value="delivery">{t('tabs.deliveryPartners', 'Delivery Partners')}</option>
          <option value="admin">{t('admin.adminsRole', 'Admins')}</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">User</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Role</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Village / Location</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Status</th>
                <th className="text-right py-3 px-4 font-semibold text-gray-600 text-xs">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={5} className="py-8 text-center text-xs text-gray-400">Loading users...</td></tr>
              ) : userList.map(u => (
                <tr key={u.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-gray-900">{u.name}</div>
                    <div className="text-xs text-gray-400">{u.email}</div>
                  </td>
                  <td className="py-3 px-4 capitalize">
                    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-forest-50 text-forest-700">{u.role}</span>
                  </td>
                  <td className="py-3 px-4 text-gray-700">{u.village || u.location || '—'}</td>
                  <td className="py-3 px-4 space-x-1">
                    <span className={`inline-flex text-xs font-medium px-2 py-0.5 rounded-full ${u.verificationStatus === 'verified' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                      {u.verificationStatus}
                    </span>
                    {u.isSuspended && (
                      <span className="inline-flex text-xs font-medium px-2 py-0.5 rounded-full bg-red-100 text-red-700">Suspended</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right space-x-1.5">
                    {(u.role === 'supplier' || u.role === 'delivery') && (
                      <button
                        onClick={() => toggleVerify(u)}
                        className="text-xs px-2.5 py-1 rounded-lg border border-forest-200 text-forest-700 hover:bg-forest-50"
                      >
                        {u.verificationStatus === 'verified' ? 'Revoke KYC' : 'Verify Partner'}
                      </button>
                    )}
                    <button
                      onClick={() => toggleSuspend(u)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-medium ${
                        u.isSuspended ? 'border-green-200 text-green-700 hover:bg-green-50' : 'border-red-200 text-red-600 hover:bg-red-50'
                      }`}
                    >
                      {u.isSuspended ? 'Reactivate' : 'Suspend'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
