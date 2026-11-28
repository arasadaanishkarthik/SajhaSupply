import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { toast } from 'sonner';

export default function AdminUsers() {
  const [userList, setUserList] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (roleFilter !== 'all') qs.set('role', roleFilter);
      if (search.trim()) qs.set('search', search.trim());
      const data = await apiRequest(`/admin/users?${qs.toString()}`);
      setUserList(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Could not load users');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const toggleVerify = async (u) => {
    const next = u.verificationStatus === 'verified' ? 'rejected' : 'verified';
    try {
      await apiRequest(`/admin/users/${u.id}/verify`, { method: 'PATCH', body: { verificationStatus: next } });
      toast.success(`Verification updated to ${next}`);
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Update failed');
    }
  };

  const toggleSuspend = async (u) => {
    try {
      await apiRequest(`/admin/users/${u.id}/suspend`, {
        method: 'PATCH',
        body: { isSuspended: !u.isSuspended, reason: !u.isSuspended ? 'Suspended by administrator' : '' },
      });
      toast.success(u.isSuspended ? 'Account reactivated' : 'Account suspended');
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Action failed');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">User Management & Verification</h2>
        <p className="text-sm text-gray-500">Approve suppliers/delivery partners and manage account suspension</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            className="input pl-10"
            placeholder="Search by name, email, or village..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        </div>
        <select className="input sm:w-48" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          <option value="all">All Roles</option>
          <option value="shopkeeper">Shopkeepers</option>
          <option value="supplier">Suppliers</option>
          <option value="delivery">Delivery Partners</option>
          <option value="admin">Admins</option>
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
