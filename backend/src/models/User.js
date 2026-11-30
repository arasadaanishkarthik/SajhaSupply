import mongoose from 'mongoose';
import { ALL_SUPPORTED_ROLES, normalizeRole } from '../config/permissions.js';

const pushTokenSchema = new mongoose.Schema({
  token: { type: String, required: true, trim: true },
  platform: { type: String, enum: ['android', 'ios', 'web'], default: 'android' },
  updatedAt: { type: Date, default: Date.now },
}, { _id: false });

const businessProfileSchema = new mongoose.Schema({
  buyerType: { type: String, enum: ['individual', 'shopkeeper', 'wholesaler', 'business'] },
  shopName: { type: String, trim: true, maxlength: 120 },
  shopType: { type: String, trim: true, maxlength: 80 },
  preferredLocation: { type: String, trim: true, maxlength: 120 },
  village: { type: String, trim: true, maxlength: 100 },
  district: { type: String, trim: true, maxlength: 100 },
  state: { type: String, trim: true, maxlength: 100 },
  pinCode: { type: String, trim: true, maxlength: 6 },
}, { _id: false });

const supplierProfileSchema = new mongoose.Schema({
  companyName: { type: String, trim: true, maxlength: 120 },
  supplierType: { type: String, trim: true, maxlength: 80 },
  businessAddress: { type: String, trim: true, maxlength: 300 },
  village: { type: String, trim: true, maxlength: 100 },
  district: { type: String, trim: true, maxlength: 100 },
  state: { type: String, trim: true, maxlength: 100 },
  pinCode: { type: String, trim: true, maxlength: 6 },
  businessDescription: { type: String, trim: true, maxlength: 1000 },
}, { _id: false });

const deliveryProfileSchema = new mongoose.Schema({
  vehicleType: { type: String, trim: true, maxlength: 80 },
  vehicleNumber: { type: String, trim: true, uppercase: true, maxlength: 30 },
  licenseNumber: { type: String, trim: true, uppercase: true, maxlength: 40 },
  village: { type: String, trim: true, maxlength: 100 },
  district: { type: String, trim: true, maxlength: 100 },
  state: { type: String, trim: true, maxlength: 100 },
  pinCode: { type: String, trim: true, maxlength: 6 },
}, { _id: false });

const userSchema = new mongoose.Schema({
  supabaseUserId: { type: String, unique: true, sparse: true, trim: true, index: true },
  authProvider: { type: String, enum: ['supabase', 'legacy', 'local_demo'], default: 'supabase' },
  username: { type: String, unique: true, sparse: true, lowercase: true, trim: true, index: true },
  preferredLanguage: { type: String, enum: ['en', 'te', 'hi'], default: 'en' },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: false, select: false },
  phone: { type: String, trim: true, default: '' },
  village: { type: String, trim: true, default: '' },
  district: { type: String, trim: true, default: '' },
  state: { type: String, trim: true, default: '' },
  role: { type: String, enum: [...ALL_SUPPORTED_ROLES, null], default: null, index: true },
  profileCompleted: { type: Boolean },
  accountStatus: {
    type: String,
    enum: ['active', 'pending', 'pending_verification', 'pending_profile', 'rejected', 'suspended', 'disabled'],
    default: 'active',
    index: true,
  },

  // Role-specific business/operator metadata
  address: { type: String, trim: true, default: '' },
  pinCode: { type: String, trim: true, default: '' },
  businessProfile: { type: businessProfileSchema, default: undefined },
  supplierProfile: { type: supplierProfileSchema, default: undefined },
  deliveryProfile: { type: deliveryProfileSchema, default: undefined },
  shopName: { type: String, trim: true, default: '' },
  shopType: { type: String, trim: true, default: '' },
  company: { type: String, trim: true, default: '' },
  businessType: { type: String, trim: true, default: '' },
  gstNumber: { type: String, trim: true, uppercase: true, default: '' },
  productCategories: { type: [String], default: [] },
  profilePhotoUrl: { type: String, trim: true, default: '' },
  verificationDocumentUrls: { type: [String], default: [] },
  location: { type: String, trim: true, default: '' },
  supplierDescription: { type: String, trim: true, default: '' },
  minOrderValue: { type: Number, default: 0, min: 0 },
  deliveryDays: { type: Number, default: 3, min: 1 },
  vehicleType: { type: String, trim: true, default: '' },
  vehicleNumber: { type: String, trim: true, default: '' },
  licenseNumber: { type: String, trim: true, default: '' },
  rating: { type: Number, default: 4.5, min: 0, max: 5 },
  completedDeliveries: { type: Number, default: 0, min: 0 },

  // Verification, moderation & session security
  isEmailVerified: { type: Boolean, default: false },
  emailVerificationTokenHash: { type: String, select: false },
  emailVerificationExpiresAt: { type: Date, select: false },
  verificationStatus: { type: String, enum: ['pending', 'verified', 'changes_requested', 'rejected'], default: 'verified' },
  verificationNote: { type: String, trim: true, default: '', maxlength: 1000 },
  isSuspended: { type: Boolean, default: false, index: true },
  suspensionReason: { type: String, trim: true, default: '' },
  tokenVersion: { type: Number, default: 0 },
  customPermissions: { type: [String], default: [] },
  revokedPermissions: { type: [String], default: [] },

  // Demo isolation flags
  isDemo: { type: Boolean, default: false, index: true },
  demoRestricted: { type: Boolean, default: false },

  // Notification settings & push tokens
  notificationPreferences: {
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: true },
    push: { type: Boolean, default: true },
    orderUpdates: { type: Boolean, default: true },
    groupUpdates: { type: Boolean, default: true },
    stockAlerts: { type: Boolean, default: true },
  },
  pushTokens: [pushTokenSchema],

  // Password reset
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpiresAt: { type: Date, select: false },
}, { timestamps: true });

userSchema.virtual('canonicalRole').get(function getCanonicalRole() {
  return normalizeRole(this.role);
});

userSchema.index({ role: 1, verificationStatus: 1, isSuspended: 1, isDemo: 1 });

export default mongoose.model('User', userSchema);
