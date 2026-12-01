import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/audit-logs?limit=50')
      .then((res) => setLogs(Array.isArray(res) ? res : res?.data || []))
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#17251F]">Audit Logs</h1>
        <p className="text-xs text-[#64746B]">Chronological record of privileged administrative and moderation actions.</p>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-[#64746B]">Loading...</div>
      ) : logs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-[#91AA56] mx-auto" />
          <div className="text-sm font-bold text-[#17251F]">No audit logs yet</div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
          {logs.map((l) => (
            <div key={l.id || l._id} className="p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-xs text-[#17251F]">{l.action}</div>
                <div className="text-[11px] text-[#64746B]">
                  Actor: {l.actorName || 'System'} ({l.actorCanonicalRole || l.actorRole || 'n/a'}) · Target: {l.targetType} {l.targetId}
                </div>
              </div>
              <div className="text-[11px] text-[#64746B]">
                {l.createdAt ? new Date(l.createdAt).toLocaleString() : ''}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

