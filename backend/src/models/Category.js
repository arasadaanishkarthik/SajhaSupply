import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 100 },
  description: { type: String, trim: true, default: '', maxlength: 400 },
  unitOptions: { type: [String], default: ['kg', 'gram', 'litre', 'piece', 'dozen', 'quintal'] },
  isActive: { type: Boolean, default: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true });

categorySchema.index({ slug: 1, isDemo: 1 }, { unique: true });

export default mongoose.model('Category', categorySchema);

