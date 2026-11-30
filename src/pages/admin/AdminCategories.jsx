import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Tags, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/categories');
      setCategories(res.data || []);
    } catch {
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name, description }),
      });
      toast.success('Category created');
      setName('');
      setDescription('');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to create category');
    }
  };

  const toggle = async (cat) => {
    try {
      await apiRequest(`/admin/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      load();
    } catch (err) {
      toast.error(err.message || 'Update failed');
    }
  };

  const remove = async (id) => {
    try {
      await apiRequest(`/admin/categories/${id}`, { method: 'DELETE' });
      toast.success('Category deleted');
      load();
    } catch (err) {
      toast.error(err.message || 'Delete failed');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#17251F]">Product Category Management</h1>
        <p className="text-xs text-[#64746B]">Create, enable/disable, and manage marketplace categories.</p>
      </div>

      <form onSubmit={create} className="bg-white rounded-2xl border border-gray-200 p-4 grid sm:grid-cols-4 gap-3">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Category Name"
          className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          className="sm:col-span-2 px-3 py-2 rounded-xl border border-gray-200 text-xs"
        />
        <button type="submit" className="inline-flex items-center justify-center gap-1.5 bg-[#31572C] text-white text-xs font-bold px-4 py-2 rounded-xl">
          <Plus className="w-4 h-4" /> Add Category
        </button>
      </form>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-[#64746B]">Loading...</div>
      ) : categories.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-2">
          <Tags className="w-8 h-8 text-[#91AA56] mx-auto" />
          <div className="text-sm font-bold text-[#17251F]">No custom categories yet</div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
          {categories.map((c) => (
            <div key={c.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm text-[#17251F]">{c.name}</div>
                <div className="text-xs text-[#64746B]">{c.slug} {c.description ? `· ${c.description}` : ''}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggle(c)}
                  className={`text-xs font-bold px-3 py-1 rounded-full ${c.isActive ? 'bg-[#ECF39E] text-[#31572C]' : 'bg-gray-100 text-[#64746B]'}`}
                >
                  {c.isActive ? 'Active' : 'Inactive'}
                </button>
                <button type="button" onClick={() => remove(c.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

