import { useEffect, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export default function AdminEnquiries() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/enquiries')
      .then((res) => setEnquiries(Array.isArray(res) ? res : res?.data || []))
      .catch(() => setEnquiries([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#17251F]">Enquiry Monitoring</h1>
        <p className="text-xs text-[#64746B]">Platform-wide buyer-to-producer product enquiries.</p>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-[#64746B]">Loading...</div>
      ) : enquiries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-2">
          <MessageSquare className="w-8 h-8 text-[#91AA56] mx-auto" />
          <div className="text-sm font-bold text-[#17251F]">No enquiries recorded yet</div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
          {enquiries.map((e) => (
            <div key={e.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm text-[#17251F]">{e.productName}</div>
                <div className="text-xs text-[#64746B]">
                  {e.requestedQuantity} {e.unit} {e.proposedPrice != null ? `· ₹${e.proposedPrice}` : ''}
                </div>
              </div>
              <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#ECF39E] text-[#31572C]">
                {e.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

