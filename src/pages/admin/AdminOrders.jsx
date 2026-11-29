import { useCallback, useEffect, useState } from 'react';
import { Search, Download, History } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiRequest, isApiUnavailable, isLocalDemoActive } from '../../lib/api';
import { orders as seedOrders } from '../../data/orders';
import { Badge } from '../../components/common/UIComponents';
import { toast } from 'sonner';

const DEMO_DISPUTES_KEY = 'sajha_demo_disputes_v1';

const getDemoOrders = () =>
  seedOrders.map((o) => ({
    ...o,
    orderNumber: o.orderNumber || o.id.toUpperCase(),
    orderType: o.orderType || o.type || 'collective',
    totalAmount: o.totalAmount ?? o.totalCost ?? 0,
    totalSavings: o.totalSavings ?? o.savings ?? 0,
  }));

const getDemoDisputes = () => {
  try {
    const raw = localStorage.getItem(DEMO_DISPUTES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch { /* ignore */ }
  const seeded = [
    {
      id: 'disp-1',
      orderNumber: 'ORD-002',
      reason: '2 bags of Basmati Rice had minor outer packaging tear at Shivpur drop',
      status: 'open',
      createdAt: '2026-11-26T10:30:00.000Z',
    },
  ];
  try { localStorage.setItem(DEMO_DISPUTES_KEY, JSON.stringify(seeded)); } catch { /* ignore */ }
  return seeded;
};

const DEMO_AUDIT_LOGS = [
  { id: 'log-1', action: 'SUPPLIER_VERIFIED', actorName: 'Admin Anish', details: 'Verified ITC Foods Division KYC documents', createdAt: '2026-11-28T09:15:00.000Z' },
  { id: 'log-2', action: 'COLLECTIVE_POOL_CLOSED', actorName: 'System', details: 'Rampur Cooking Oil Pool reached 100% threshold', createdAt: '2026-11-27T16:40:00.000Z' },
];

export default function AdminOrders() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [resolutionNotes, setResolutionNotes] = useState({});
  const [loading, setLoading] = useState(true);

  const loadLocal = useCallback(() => {
    setOrders(getDemoOrders());
    setDisputes(getDemoDisputes());
    setAuditLogs(DEMO_AUDIT_LOGS);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    if (isLocalDemoActive()) {
      loadLocal();
      setLoading(false);
      return;
    }
    try {
      const [ordRes, dispRes, logRes] = await Promise.all([
        apiRequest('/admin/orders'),
        apiRequest('/admin/disputes'),
        apiRequest('/admin/audit-logs?limit=15').catch(() => []),
      ]);
      setOrders(Array.isArray(ordRes) ? ordRes : []);
      setDisputes(Array.isArray(dispRes) ? dispRes : []);
      setAuditLogs(Array.isArray(logRes) ? logRes : []);
    } catch (err) {
      if (isApiUnavailable(err)) {
        loadLocal();
      } else {
        toast.error(err.message || 'Could not load admin orders');
      }
    } finally {
      setLoading(false);
    }
  }, [loadLocal]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filtered = orders
    .filter(o => filter === 'all' || o.status === filter)
    .filter(o => typeFilter === 'all' || o.orderType === typeFilter)
    .filter(o =>
      (o.orderNumber || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.village || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.items?.[0]?.productName || '').toLowerCase().includes(search.toLowerCase()),
    );

  const exportCsv = () => {
    const header = 'OrderNumber,Type,Village,Supplier,TotalAmount,Savings,Status\n';
    const rows = filtered
      .map(o => `${o.orderNumber},${o.orderType},"${o.village}","${o.supplierName}",${o.totalAmount},${o.totalSavings},${o.status}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sajhasupply-orders-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const resolveDispute = async (id, status) => {
    const note = resolutionNotes[id]?.trim() || `Marked ${status} by administrator`;
    const resolveLocal = () => {
      const updated = getDemoDisputes().map((d) =>
        d.id === id ? { ...d, status, resolutionNote: note } : d,
      );
      try { localStorage.setItem(DEMO_DISPUTES_KEY, JSON.stringify(updated)); } catch { /* ignore */ }
      setDisputes(updated);
      toast.success(`Dispute marked ${status}`);
    };
    if (isLocalDemoActive()) {
      resolveLocal();
      return;
    }
    try {
      await apiRequest(`/admin/disputes/${id}`, {
        method: 'PATCH',
        body: { status, resolutionNote: note },
      });
      toast.success(`Dispute marked ${status}`);
      loadAll();
    } catch (err) {
      if (isApiUnavailable(err)) {
        resolveLocal();
      } else {
        toast.error(err.message || 'Could not update dispute');
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">{t('admin.orderMonitoring')}</h2>
          <p className="text-sm text-gray-500">Monitor collective and individual orders, resolve disputes, and review security audit logs</p>
        </div>
        <button onClick={exportCsv} className="btn-secondary text-xs flex items-center gap-1.5 self-start">
          <Download className="w-3.5 h-3.5" /> Export Orders CSV
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            className="input pl-10"
            placeholder={t('common.search')}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        </div>
        <select className="input sm:w-44" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
          <option value="all">{t('common.all')}</option>
          <option value="collective">Collective Only</option>
          <option value="individual">Individual Only</option>
        </select>
        <select className="input sm:w-40" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">{t('common.all')}</option>
          <option value="pending">{t('orders.statusPending')}</option>
          <option value="accepted">{t('orders.statusAccepted')}</option>
          <option value="processing">{t('orders.statusProcessing')}</option>
          <option value="dispatched">{t('orders.statusDispatched')}</option>
          <option value="delivered">{t('orders.statusDelivered')}</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">{t('orders.orderNumber')}</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Product</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Village</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Supplier</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Amount</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Type</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={7} className="py-8 text-center text-xs text-gray-400">{t('common.loading')}</td></tr>
              ) : filtered.map(o => (
                <tr key={o.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-gray-600">{o.orderNumber}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-gray-900">{o.items?.[0]?.productName || 'Order'}</div>
                    <div className="text-xs text-gray-500">{(o.items || []).reduce((s, i) => s + i.quantity, 0)} units</div>
                  </td>
                  <td className="py-3 px-4 font-medium text-gray-800">{o.village}</td>
                  <td className="py-3 px-4 text-gray-600 text-xs">{o.supplierName}</td>
                  <td className="py-3 px-4 font-bold text-gray-900">₹{o.totalAmount?.toLocaleString()}</td>
                  <td className="py-3 px-4"><Badge status={o.orderType} /></td>
                  <td className="py-3 px-4"><Badge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card p-5 space-y-3">
        <h3 className="font-bold text-gray-900">Complaints &amp; Disputes</h3>
        {disputes.length === 0 ? (
          <p className="text-xs text-gray-500">{t('common.noData')}</p>
        ) : disputes.map(d => (
          <div key={d.id} className="p-3 bg-page rounded-xl border border-gray-100 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-sm text-gray-900">{d.subject}</div>
                <div className="text-xs text-gray-500">{d.userName} ({d.userRole}) — {d.description}</div>
              </div>
              <Badge status={d.status} />
            </div>
            {(d.status === 'open' || d.status === 'in_review') && (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  className="input flex-1 text-xs py-1.5"
                  placeholder="Resolution note..."
                  value={resolutionNotes[d.id] || ''}
                  onChange={e => setResolutionNotes(p => ({ ...p, [d.id]: e.target.value }))}
                />
                <button onClick={() => resolveDispute(d.id, 'resolved')} className="btn-primary text-xs py-1.5 px-3">
                  {t('admin.resolveDispute')}
                </button>
                <button onClick={() => resolveDispute(d.id, 'dismissed')} className="btn-secondary text-xs py-1.5 px-3 text-red-600">
                  {t('admin.dismissDispute')}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="card p-5 space-y-3">
        <h3 className="font-bold text-gray-900 flex items-center gap-2">
          <History className="w-4 h-4 text-forest-600" /> {t('admin.auditLogs')}
        </h3>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-gray-500">{t('common.noData')}</p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {auditLogs.map(log => (
              <div key={log.id} className="p-2.5 bg-page rounded-xl border border-gray-100 text-xs flex justify-between gap-3">
                <div>
                  <span className="font-bold text-forest-700">{log.action}</span> · {log.targetType} ({log.actorName || log.actorRole})
                </div>
                <span className="text-gray-400 shrink-0">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
