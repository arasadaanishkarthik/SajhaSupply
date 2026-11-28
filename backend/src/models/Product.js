import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  legacyId: { type: String, unique: true, sparse: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  category: { type: String, required: true, index: true },
  categoryId: { type: String, default: '' },
  variant: { type: String, default: '' },
  image: { type: String, default: '' },
  price: { type: Number, required: true, min: 0 },
  wholesalePrice: { type: Number, required: true, min: 0 },
  minimumOrderQuantity: { type: Number, default: 1, min: 1 },
  availableStock: { type: Number, default: 0, min: 0 },
  supplier: { type: String, default: '' },
  supplierId: { type: String, default: '' },
  unit: { type: String, default: 'unit' },
  rating: { type: Number, default: 0 },
  reviews: { type: Number, default: 0 },
  tags: [{ type: String }],
}, { timestamps: { createdAt: true, updatedAt: true } });

productSchema.index({ name: 'text', description: 'text', category: 'text' });
export default mongoose.model('Product', productSchema);
