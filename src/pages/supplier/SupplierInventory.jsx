import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Edit2, Trash2, Search, AlertTriangle, Upload } from 'lucide-react';
import { useProducts, loadDemoProducts, saveDemoProducts } from '../../hooks/useProducts';
import { getDefaultProductImage, resolveCategoryId } from '../../data/products';
import { apiRequest, isApiUnavailable, isLocalDemoActive, resolveMediaUrl } from '../../lib/api';
import { Modal } from '../../components/common/UIComponents';
import { toast } from 'sonner';

export default function SupplierInventory() {
  const { t } = useTranslation();
  const { products: items, loading, refresh } = useProducts({ mine: true });
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    variant: '',
    category: 'Rice & Grains',
    unitPrice: '',
    bulkPrice: '',
    stock: '',
    minBulkQty: 100,
    lowStockThreshold: 100,
    unit: 'unit',
    image: '',
    description: '',
    orderDeadline: '',
    deliveryAvailable: true,
  });

  const filtered = items.filter(i =>
    i.name.toLowerCase().includes(search.toLowerCase()) ||
    i.category.toLowerCase().includes(search.toLowerCase()),
  );

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const readLocalImage = () => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setForm(prev => ({ ...prev, image: reader.result }));
          toast.success('Image attached');
        }
      };
      reader.readAsDataURL(file);
    };
    if (isLocalDemoActive()) {
      readLocalImage();
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      if (editingItem?.id) fd.append('productId', editingItem.id);
      const res = await apiRequest('/products/upload-image', { method: 'POST', formData: fd });
      setForm(prev => ({ ...prev, image: res.url }));
      toast.success('Image uploaded');
    } catch (err) {
      if (isApiUnavailable(err)) {
        readLocalImage();
      } else {
        toast.error(err.message || 'Image upload failed');
      }
    } finally {
      setUploading(false);
    }
  };

  const saveDemoProduct = () => {
    const all = loadDemoProducts();
    const resolvedCategoryId = resolveCategoryId(form.category);
    const resolvedImage = form.image || getDefaultProductImage(form.category, form.name);
    if (editingItem) {
      const next = all.map(item =>
        item.id === editingItem.id
          ? {
              ...item,
              ...form,
              categoryId: resolvedCategoryId,
              image: resolvedImage,
              unitPrice: Number(form.unitPrice),
              bulkPrice: Number(form.bulkPrice),
              stock: Number(form.stock),
              minBulkQty: Number(form.minBulkQty),
              lowStockThreshold: Number(form.lowStockThreshold),
            }
          : item
      );
      saveDemoProducts(next);
      toast.success('Product updated successfully!');
    } else {
      const newItem = {
        id: `p-${Date.now()}`,
        ...form,
        categoryId: resolvedCategoryId,
        supplier: 'ITC Foods Division',
        supplierId: 's2',
        isDemoAdded: true,
        unitPrice: Number(form.unitPrice),
        bulkPrice: Number(form.bulkPrice),
        stock: Number(form.stock),
        minBulkQty: Number(form.minBulkQty),
        lowStockThreshold: Number(form.lowStockThreshold),
        image: resolvedImage,
        rating: 4.8,
        reviews: 12,
      };
      saveDemoProducts([newItem, ...all]);
      toast.success('New product added to catalog!');
    }
    setModalOpen(false);
    setEditingItem(null);
    refresh();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    if (isLocalDemoActive()) {
      saveDemoProduct();
      setSaving(false);
      return;
    }
    try {
      const payload = {
        name: form.name,
        variant: form.variant,
        category: form.category,
        categoryId: resolveCategoryId(form.category),
        price: Number(form.unitPrice),
        wholesalePrice: Number(form.bulkPrice),
        availableStock: Number(form.stock),
        minimumOrderQuantity: Number(form.minBulkQty),
        lowStockThreshold: Number(form.lowStockThreshold),
        unit: form.unit,
        image: form.image || getDefaultProductImage(form.category, form.name),
        description: form.description,
        orderDeadline: form.orderDeadline || null,
        deliveryAvailable: Boolean(form.deliveryAvailable),
      };
      if (editingItem) {
        await apiRequest(`/products/${editingItem.id}`, { method: 'PATCH', body: payload });
        toast.success('Product updated successfully!');
      } else {
        await apiRequest('/products', { method: 'POST', body: payload });
        toast.success('New product added to catalog!');
      }
      setModalOpen(false);
      setEditingItem(null);
      refresh();
    } catch (err) {
      if (isApiUnavailable(err)) {
        saveDemoProduct();
      } else {
        toast.error(err.message || 'Could not save product');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      variant: item.variant || '',
      category: item.category,
      unitPrice: item.unitPrice,
      bulkPrice: item.bulkPrice,
      stock: item.stock,
      minBulkQty: item.minBulkQty || 100,
      lowStockThreshold: item.lowStockThreshold || 100,
      unit: item.unit || 'unit',
      image: item.image || '',
      description: item.description || '',
      orderDeadline: item.orderDeadline ? String(item.orderDeadline).slice(0, 10) : '',
      deliveryAvailable: item.deliveryAvailable !== false,
    });
    setModalOpen(true);
  };

  const handleDelete = async (id, name) => {
    if (isLocalDemoActive()) {
      saveDemoProducts(loadDemoProducts().filter(p => p.id !== id));
      toast.success(`Removed ${name} from inventory`);
      refresh();
      return;
    }
    try {
      await apiRequest(`/products/${id}`, { method: 'DELETE' });
      toast.success(`Removed ${name} from inventory`);
      refresh();
    } catch (err) {
      if (isApiUnavailable(err)) {
        saveDemoProducts(loadDemoProducts().filter(p => p.id !== id));
        toast.success(`Removed ${name} from inventory`);
        refresh();
      } else {
        toast.error(err.message || 'Could not delete product');
      }
    }
  };

  const openNew = () => {
    setEditingItem(null);
    setForm({
      name: '',
      variant: '1 kg',
      category: 'Rice & Grains',
      unitPrice: 100,
      bulkPrice: 85,
      stock: 1000,
      minBulkQty: 100,
      lowStockThreshold: 100,
      unit: 'pack',
      image: '',
      description: '',
      orderDeadline: '',
      deliveryAvailable: true,
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">{t('supplier.inventoryTitle', 'Inventory Management')}</h2>
          <p className="text-sm text-gray-500">{t('supplier.inventorySub', 'Track stock levels, upload product imagery, and manage wholesale catalog')}</p>
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2 self-start">
          <Plus className="w-4 h-4" /> {t('supplier.addProduct', 'Add Product')}
        </button>
      </div>

      <div className="relative">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={t('supplier.searchPlaceholder', 'Search products by name or category...')}
          className="input pl-10"
        />
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Product</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Category</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Retail</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Bulk Price</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">MOQ</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-xs">Stock Status</th>
                <th className="text-right py-3 px-4 font-semibold text-gray-600 text-xs">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={7} className="py-8 text-center text-gray-400 text-xs">Loading inventory...</td></tr>
              ) : filtered.map(item => (
                <tr key={item.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      {item.image && <img src={resolveMediaUrl(item.image)} alt="" className="w-9 h-9 rounded-lg object-cover bg-gray-100" />}
                      <div>
                        <div className="font-semibold text-gray-900">{item.name}</div>
                        <div className="text-xs text-gray-500">{item.variant}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-gray-600">{item.category}</td>
                  <td className="py-3 px-4 font-semibold text-gray-800">₹{item.unitPrice}</td>
                  <td className="py-3 px-4 font-bold text-forest-600">₹{item.bulkPrice}</td>
                  <td className="py-3 px-4 text-gray-600">{item.minBulkQty} {item.unit}</td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                      !item.lowStock ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                    }`}>
                      {item.lowStock && <AlertTriangle className="w-3 h-3 text-red-500" />}
                      {item.stock} in stock
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => handleEdit(item)} className="p-1.5 text-gray-500 hover:text-forest-600 hover:bg-forest-50 rounded-lg transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(item.id, item.name)} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingItem ? 'Edit Product' : 'Add New Product'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label">Product Name</label>
            <input className="input" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Fortune Sunflower Oil" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Variant / Size</label>
              <input className="input" required value={form.variant} onChange={e => setForm({ ...form, variant: e.target.value })} placeholder="e.g. 1 Litre" />
            </div>
            <div>
              <label className="label">Category</label>
              <select className="input" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                {['Rice & Grains', 'Cooking Oil', 'Pulses', 'Dairy Products', 'Beverages', 'Snacks', 'Personal Care', 'Household Essentials'].map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Retail (₹)</label>
              <input type="number" className="input" required value={form.unitPrice} onChange={e => setForm({ ...form, unitPrice: e.target.value })} />
            </div>
            <div>
              <label className="label">Bulk Price (₹)</label>
              <input type="number" className="input" required value={form.bulkPrice} onChange={e => setForm({ ...form, bulkPrice: e.target.value })} />
            </div>
            <div>
              <label className="label">Stock Qty</label>
              <input type="number" className="input" required value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">MOQ</label>
              <input type="number" className="input" value={form.minBulkQty} onChange={e => setForm({ ...form, minBulkQty: e.target.value })} />
            </div>
            <div>
              <label className="label">Low Stock Alert Threshold</label>
              <input type="number" className="input" value={form.lowStockThreshold} onChange={e => setForm({ ...form, lowStockThreshold: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="label">Order Deadline (Optional)</label>
              <input type="date" className="input text-xs" value={form.orderDeadline} onChange={e => setForm({ ...form, orderDeadline: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.deliveryAvailable}
                onChange={e => setForm({ ...form, deliveryAvailable: e.target.checked })}
                className="rounded border-gray-300 text-forest-600 focus:ring-forest-500"
              />
              Delivery Available
            </label>
          </div>
          <div>
            <label className="label">Product Image (Upload or URL)</label>
            <div className="flex gap-2">
              <input className="input flex-1 text-xs" placeholder="https://... or upload" value={form.image} onChange={e => setForm({ ...form, image: e.target.value })} />
              <label className="btn-secondary text-xs px-3 py-2 cursor-pointer flex items-center gap-1">
                <Upload className="w-3.5 h-3.5" /> {uploading ? '...' : 'Upload'}
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>
            </div>
          </div>
          <div>
            <label className="label">Product Description</label>
            <textarea
              className="input h-20 resize-none text-xs"
              placeholder="Packaging, shelf life, quality grades..."
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="flex gap-3 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Product'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
