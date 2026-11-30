import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Leaf,
  Store,
  Factory,
  CheckCircle2,
  Upload,
  X,
  FileText,
  ArrowRight,
  LogOut,
  ShieldCheck,
  Image as ImageIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth, getPostAuthRoute } from '../../context/AuthContext';
import { categories } from '../../data/products';
import { getApiBase, getAuthToken, resolveMediaUrl } from '../../lib/api';
import LanguageSelector from '../../components/common/LanguageSelector';
import TwoFactorOtpCard, { generateOtpCode, maskContact } from '../../components/auth/TwoFactorOtpCard';
import { sendWelcomeEmail } from '../../services/emailService';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra',
  'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

const SHOP_TYPES = [
  'Kirana / General Store',
  'Grocery & Provision Mart',
  'Mini Supermarket',
  'Dairy & Beverage Parlour',
  'Agri-Input & Rural Store',
  'Other',
];

const BUSINESS_TYPES = [
  'Manufacturer',
  'Authorized Distributor',
  'Wholesale Trader',
  'Agro-Processor / Mill',
  'Co-operative / FPO',
  'Other',
];

const SUPPLIER_CATEGORIES = categories.filter((c) => c.id !== 'all').map((c) => c.name);
const PIN_REGEX = /^[1-9]\d{5}$/;
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i;

function normalizeMobile(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits;
}

export default function CompleteProfilePage() {
  const { currentUser, isLoading, completeProfile, uploadOnboardingFile, logout, checkUsernameAvailability } = useAuth();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDocs, setUploadingDocs] = useState(false);
  const [errors, setErrors] = useState({});

  const [form, setForm] = useState({
    username: '',
    name: '',
    phone: '',
    address: '',
    village: '',
    district: '',
    state: 'Uttar Pradesh',
    pinCode: '',
    gstNumber: '',
    shopName: '',
    shopType: 'Kirana / General Store',
    profilePhotoUrl: '',
    company: '',
    businessType: 'Wholesale Trader',
    businessDescription: '',
    productCategories: [],
    verificationDocumentUrls: [],
  });

  const [otpChallenge, setOtpChallenge] = useState(null);

  useEffect(() => {
    if (!currentUser) return;
    setForm((prev) => ({
      ...prev,
      username: prev.username || currentUser.username || '',
      name: prev.name || currentUser.name || '',
      phone: prev.phone || currentUser.phone || currentUser.mobile || '',
      address: prev.address || currentUser.address || '',
      village: prev.village || currentUser.village || '',
      district: prev.district || currentUser.district || '',
      state: prev.state || currentUser.state || 'Uttar Pradesh',
      pinCode: prev.pinCode || currentUser.pinCode || '',
      gstNumber: prev.gstNumber || currentUser.gstNumber || '',
      shopName: prev.shopName || currentUser.shopName || '',
      shopType: prev.shopType || currentUser.shopType || 'Kirana / General Store',
      profilePhotoUrl: prev.profilePhotoUrl || currentUser.profilePhotoUrl || '',
      company: prev.company || currentUser.company || '',
      businessType: prev.businessType || currentUser.businessType || 'Wholesale Trader',
      businessDescription: prev.businessDescription || currentUser.supplierProfile?.businessDescription || currentUser.supplierDescription || '',
      productCategories: prev.productCategories.length ? prev.productCategories : (currentUser.productCategories || []),
      verificationDocumentUrls: prev.verificationDocumentUrls.length ? prev.verificationDocumentUrls : (currentUser.verificationDocumentUrls || []),
    }));
  }, [currentUser]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAF8]">
        <div className="animate-spin w-8 h-8 border-4 border-forest-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser.isLocalDemo) {
    return <Navigate to={getPostAuthRoute(currentUser)} replace />;
  }

  if (!otpChallenge && currentUser.profileCompleted && currentUser.role) {
    return <Navigate to={getPostAuthRoute(currentUser)} replace />;
  }

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const toggleCategory = (cat) => {
    setForm((prev) => {
      const exists = prev.productCategories.includes(cat);
      const next = exists
        ? prev.productCategories.filter((item) => item !== cat)
        : [...prev.productCategories, cat];
      return { ...prev, productCategories: next };
    });
    if (errors.productCategories) {
      setErrors((prev) => ({ ...prev, productCategories: '' }));
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadOnboardingFile(file, 'profile_photo');
      setField('profilePhotoUrl', uploaded.url);
      toast.success('Profile photo uploaded');
    } catch (err) {
      toast.error(err.message || 'Could not upload profile photo');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleDocUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (form.verificationDocumentUrls.length >= 5) {
      toast.error('You can upload up to 5 verification documents');
      return;
    }
    setUploadingDocs(true);
    try {
      const uploaded = await uploadOnboardingFile(file, 'verification_doc');
      setField('verificationDocumentUrls', [...form.verificationDocumentUrls, uploaded.url]);
      toast.success('Verification document uploaded');
    } catch (err) {
      toast.error(err.message || 'Could not upload verification document');
    } finally {
      setUploadingDocs(false);
      e.target.value = '';
    }
  };

  const validateForm = () => {
    const nextErrors = {};
    if (!selectedRole) nextErrors.role = 'Please select whether you are registering as a Shopkeeper or Supplier.';
    if (!form.username.trim()) {
      nextErrors.username = 'A unique username is required.';
    } else if (!/^[a-z0-9][a-z0-9_]{2,23}$/.test(form.username.trim().toLowerCase())) {
      nextErrors.username = 'Use 3–24 lowercase letters, numbers, or underscores.';
    }
    if (form.name.trim().length < 2) nextErrors.name = 'Full name is required (min 2 characters).';
    if (!/^[6-9]\d{9}$/.test(normalizeMobile(form.phone))) {
      nextErrors.phone = 'Enter a valid 10-digit Indian mobile number.';
    }
    if (form.address.trim().length < 5) nextErrors.address = 'Address must be at least 5 characters.';
    if (form.village.trim().length < 2) {
      nextErrors.village = selectedRole === 'supplier' ? 'City is required.' : 'Village or city is required.';
    }
    if (form.district.trim().length < 2) nextErrors.district = 'District is required.';
    if (!form.state.trim()) nextErrors.state = 'State is required.';
    if (!PIN_REGEX.test(form.pinCode.trim())) nextErrors.pinCode = 'Enter a valid 6-digit PIN code.';
    if (form.gstNumber.trim() && !GST_REGEX.test(form.gstNumber.trim())) {
      nextErrors.gstNumber = 'Enter a valid 15-character GSTIN or leave blank.';
    }

    if (selectedRole === 'shopkeeper') {
      if (form.shopName.trim().length < 2) nextErrors.shopName = 'Shop name is required.';
      if (!form.shopType.trim()) nextErrors.shopType = 'Shop type is required.';
    }

    if (selectedRole === 'supplier') {
      if (form.company.trim().length < 2) nextErrors.company = 'Company or business name is required.';
      if (!form.businessType.trim()) nextErrors.businessType = 'Business type is required.';
      if (form.productCategories.length === 0) {
        nextErrors.productCategories = 'Select at least one product category supplied.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error('Please fix the highlighted profile fields.');
      return;
    }

    setSubmitting(true);
    try {
      const avail = await checkUsernameAvailability(form.username.trim()).catch(() => ({ available: true }));
      if (avail && avail.available === false) {
        setErrors((prev) => ({ ...prev, username: 'This username is already taken.' }));
        setSubmitting(false);
        return;
      }

      const payload = {
        role: selectedRole,
        username: form.username.trim().toLowerCase(),
        name: form.name.trim(),
        phone: normalizeMobile(form.phone),
        address: form.address.trim(),
        village: form.village.trim(),
        district: form.district.trim(),
        state: form.state.trim(),
        pinCode: form.pinCode.trim(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        ...(selectedRole === 'shopkeeper'
          ? {
              shopName: form.shopName.trim(),
              shopType: form.shopType.trim(),
              profilePhotoUrl: form.profilePhotoUrl || '',
            }
          : {
              company: form.company.trim(),
              businessType: form.businessType.trim(),
              businessDescription: form.businessDescription.trim(),
              productCategories: form.productCategories,
              verificationDocumentUrls: form.verificationDocumentUrls,
            }),
      };

      const savedUser = await completeProfile(payload);
      toast.success('Profile saved! Please verify your 6-digit OTP to continue.');
      setOtpChallenge({
        user: savedUser,
        contactLabel: maskContact({ phone: form.phone, email: currentUser.email }, currentUser.email),
        code: generateOtpCode(),
      });
    } catch (err) {
      toast.error(err.message || 'Could not complete profile setup');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] py-8 px-4 relative overflow-hidden">
      <div className="ambient-glow-tl" />
      <div className="ambient-glow-br" />

      <div className="max-w-3xl mx-auto relative z-10 space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 bg-forest-600 rounded-2xl flex items-center justify-center shadow-md shadow-forest-600/20 group-hover:bg-forest-700 transition-all">
              <Leaf className="w-5 h-5 text-white" />
            </div>
            <span className="font-extrabold text-2xl text-[#17251F] tracking-tight">
              Sajha<span className="text-forest-600">Supply</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <LanguageSelector compact />
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="btn-secondary flex items-center gap-1.5 text-xs py-2 px-3.5"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6 sm:p-8 border border-white/80 shadow-2xl space-y-6"
        >
          {otpChallenge ? (
            <TwoFactorOtpCard
              contactLabel={otpChallenge.contactLabel}
              activeCode={otpChallenge.code}
              onResend={() =>
                setOtpChallenge((prev) => (prev ? { ...prev, code: generateOtpCode() } : prev))
              }
              onVerified={() => {
                const target = getPostAuthRoute(otpChallenge.user);
                sendWelcomeEmail({
                  to_name: otpChallenge.user?.name || form.name,
                  to_email: otpChallenge.user?.email || currentUser?.email,
                  role: otpChallenge.user?.canonicalRole || otpChallenge.user?.role || selectedRole,
                  dashboardPath: target,
                }).then((res) => {
                  if (res?.success && !res?.duplicate) {
                    toast.success('Welcome & OTP verified email sent!');
                  }
                });
                setOtpChallenge(null);
                navigate(target, { replace: true });
              }}
              onChangeAccount={handleSwitchAccount}
            />
          ) : (
          <>
          {/* Trusted Google Account Prefill Summary */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-gray-100">
            <div>
              <span className="badge bg-forest-100/80 text-forest-800 border border-forest-200 mb-2 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" /> Step 1 of 1 · First-Time Profile Setup
              </span>
              <h1 className="text-2xl font-extrabold text-[#17251F] tracking-tight">Complete Your SajhaSupply Profile</h1>
              <p className="text-xs sm:text-sm text-[#64746B] mt-1">
                Choose your marketplace role and verify business details before entering your dashboard.
              </p>
            </div>
            <div className="flex items-center gap-3 bg-white/75 px-3.5 py-2.5 rounded-2xl border border-white/90 shadow-xs shrink-0">
              {currentUser.profilePhotoUrl ? (
                <img
                  src={resolveMediaUrl(currentUser.profilePhotoUrl)}
                  alt={currentUser.name}
                  className="w-10 h-10 rounded-xl object-cover border border-forest-100"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-forest-600 text-white font-bold flex items-center justify-center text-sm">
                  {currentUser.avatar || 'SS'}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#17251F] truncate">{currentUser.name}</div>
                <div className="text-[11px] text-[#64746B] truncate">{currentUser.email}</div>
              </div>
            </div>
          </div>

          {/* Role Selection Cards */}
          <div className="space-y-3">
            <label className="label text-sm">Select Your Account Role</label>
            <div className="grid sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  setSelectedRole('shopkeeper');
                  setErrors((prev) => ({ ...prev, role: '' }));
                }}
                className={`p-5 rounded-2xl border-2 text-left transition-all ${
                  selectedRole === 'shopkeeper'
                    ? 'border-forest-600 bg-forest-50/90 shadow-md shadow-forest-600/10'
                    : 'border-white/80 bg-white/60 hover:bg-white/90'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <div className="w-10 h-10 rounded-xl bg-forest-100 text-forest-700 flex items-center justify-center">
                    <Store className="w-5 h-5" />
                  </div>
                  {selectedRole === 'shopkeeper' && <CheckCircle2 className="w-5 h-5 text-forest-600" />}
                </div>
                <div className="font-bold text-base text-[#17251F]">Shopkeeper</div>
                <p className="text-xs text-[#64746B] mt-1 leading-relaxed">
                  For kirana shops, rural marts, and retailers buying FMCG inventory individually or through village collective buying groups.
                </p>
                <div className="mt-3 text-[11px] font-semibold text-forest-700">Instant dashboard activation</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedRole('supplier');
                  setErrors((prev) => ({ ...prev, role: '' }));
                }}
                className={`p-5 rounded-2xl border-2 text-left transition-all ${
                  selectedRole === 'supplier'
                    ? 'border-forest-600 bg-forest-50/90 shadow-md shadow-forest-600/10'
                    : 'border-white/80 bg-white/60 hover:bg-white/90'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                    <Factory className="w-5 h-5" />
                  </div>
                  {selectedRole === 'supplier' && <CheckCircle2 className="w-5 h-5 text-forest-600" />}
                </div>
                <div className="font-bold text-base text-[#17251F]">Supplier</div>
                <p className="text-xs text-[#64746B] mt-1 leading-relaxed">
                  For manufacturers, distributors, and wholesale traders listing bulk catalogs, tiered pricing, and fulfilling orders.
                </p>
                <div className="mt-3 text-[11px] font-semibold text-amber-700">Requires admin verification before selling</div>
              </button>
            </div>
            {errors.role && <p className="text-xs text-red-600 font-medium">{errors.role}</p>}
          </div>

          {/* Role-Specific Registration Form */}
          <AnimatePresence mode="wait">
            {selectedRole && (
              <motion.form
                key={selectedRole}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                onSubmit={handleSubmit}
                className="space-y-5 pt-2 border-t border-gray-100"
              >
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Full Name *</label>
                    <input
                      className="input"
                      value={form.name}
                      onChange={(e) => setField('name', e.target.value)}
                      placeholder="Ramesh Kumar Yadav"
                      required
                    />
                    {errors.name && <p className="text-[11px] text-red-600 mt-1">{errors.name}</p>}
                  </div>

                  <div>
                    <label className="label">Username (Unique Handle) *</label>
                    <input
                      className="input lowercase"
                      value={form.username}
                      onChange={(e) => setField('username', e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                      placeholder="e.g. yadav_kirana"
                      maxLength={24}
                      required
                    />
                    {errors.username && <p className="text-[11px] text-red-600 mt-1">{errors.username}</p>}
                  </div>

                  <div>
                    <label className="label">Google Email (Verified)</label>
                    <input className="input bg-gray-100/70 text-[#64746B] cursor-not-allowed" value={currentUser.email} disabled />
                  </div>

                  <div>
                    <label className="label">Mobile Number *</label>
                    <input
                      className="input"
                      value={form.phone}
                      onChange={(e) => setField('phone', e.target.value)}
                      placeholder="9876543210"
                      required
                    />
                    {errors.phone && <p className="text-[11px] text-red-600 mt-1">{errors.phone}</p>}
                  </div>

                  {selectedRole === 'shopkeeper' ? (
                    <>
                      <div>
                        <label className="label">Shop Name *</label>
                        <input
                          className="input"
                          value={form.shopName}
                          onChange={(e) => setField('shopName', e.target.value)}
                          placeholder="e.g. Yadav General Store"
                          required
                        />
                        {errors.shopName && <p className="text-[11px] text-red-600 mt-1">{errors.shopName}</p>}
                      </div>
                      <div>
                        <label className="label">Shop Type *</label>
                        <select
                          className="input"
                          value={form.shopType}
                          onChange={(e) => setField('shopType', e.target.value)}
                        >
                          {SHOP_TYPES.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                        {errors.shopType && <p className="text-[11px] text-red-600 mt-1">{errors.shopType}</p>}
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="label">Company or Business Name *</label>
                        <input
                          className="input"
                          value={form.company}
                          onChange={(e) => setField('company', e.target.value)}
                          placeholder="e.g. Bharat Agro Distributors"
                          required
                        />
                        {errors.company && <p className="text-[11px] text-red-600 mt-1">{errors.company}</p>}
                      </div>
                      <div>
                        <label className="label">Business Type *</label>
                        <select
                          className="input"
                          value={form.businessType}
                          onChange={(e) => setField('businessType', e.target.value)}
                        >
                          {BUSINESS_TYPES.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                        {errors.businessType && <p className="text-[11px] text-red-600 mt-1">{errors.businessType}</p>}
                      </div>
                    </>
                  )}

                  <div>
                    <label className="label">GST Number (Optional)</label>
                    <input
                      className="input uppercase"
                      value={form.gstNumber}
                      onChange={(e) => setField('gstNumber', e.target.value.toUpperCase())}
                      placeholder="e.g. 09AAACH7409R1ZZ"
                      maxLength={15}
                    />
                    {errors.gstNumber && <p className="text-[11px] text-red-600 mt-1">{errors.gstNumber}</p>}
                  </div>
                </div>

                <div>
                  <label className="label">{selectedRole === 'supplier' ? 'Business Address *' : 'Shop Address *'}</label>
                  <input
                    className="input"
                    value={form.address}
                    onChange={(e) => setField('address', e.target.value)}
                    placeholder="Plot / Ward No., Market Road, Landmark"
                    required
                  />
                  {errors.address && <p className="text-[11px] text-red-600 mt-1">{errors.address}</p>}
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="label">{selectedRole === 'supplier' ? 'City *' : 'Village or City *'}</label>
                    <input
                      className="input"
                      value={form.village}
                      onChange={(e) => setField('village', e.target.value)}
                      placeholder="Rampur"
                      required
                    />
                    {errors.village && <p className="text-[11px] text-red-600 mt-1">{errors.village}</p>}
                  </div>

                  <div>
                    <label className="label">District *</label>
                    <input
                      className="input"
                      value={form.district}
                      onChange={(e) => setField('district', e.target.value)}
                      placeholder="Sitapur"
                      required
                    />
                    {errors.district && <p className="text-[11px] text-red-600 mt-1">{errors.district}</p>}
                  </div>

                  <div>
                    <label className="label">State *</label>
                    <select
                      className="input"
                      value={form.state}
                      onChange={(e) => setField('state', e.target.value)}
                    >
                      {INDIAN_STATES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {errors.state && <p className="text-[11px] text-red-600 mt-1">{errors.state}</p>}
                  </div>

                  <div>
                    <label className="label">PIN Code *</label>
                    <input
                      className="input"
                      value={form.pinCode}
                      onChange={(e) => setField('pinCode', e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                      placeholder="261001"
                      maxLength={6}
                      required
                    />
                    {errors.pinCode && <p className="text-[11px] text-red-600 mt-1">{errors.pinCode}</p>}
                  </div>
                </div>

                {selectedRole === 'shopkeeper' && (
                  <div className="p-4 rounded-2xl bg-white/60 border border-white/90 space-y-3">
                    <label className="label mb-0">Profile Photo (Optional)</label>
                    <div className="flex flex-wrap items-center gap-4">
                      {form.profilePhotoUrl ? (
                        <div className="relative">
                          <img
                            src={resolveMediaUrl(form.profilePhotoUrl)}
                            alt="Profile preview"
                            className="w-14 h-14 rounded-2xl object-cover border border-forest-200"
                          />
                          <button
                            type="button"
                            onClick={() => setField('profilePhotoUrl', '')}
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center"
                            title="Remove photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-gray-100 text-[#64746B] flex items-center justify-center">
                          <ImageIcon className="w-6 h-6" />
                        </div>
                      )}
                      <label className="btn-secondary text-xs py-2 px-3.5 cursor-pointer inline-flex items-center gap-2">
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          onChange={handlePhotoUpload}
                          disabled={uploadingPhoto}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {selectedRole === 'supplier' && (
                  <div>
                    <label className="label">Business Description (Optional)</label>
                    <textarea
                      className="input min-h-20"
                      value={form.businessDescription}
                      onChange={(e) => setField('businessDescription', e.target.value)}
                      maxLength={1000}
                    />
                  </div>
                )}

                {selectedRole === 'supplier' && (
                  <>
                    <div className="space-y-2">
                      <label className="label">Product Categories Supplied * (Select one or more)</label>
                      <div className="flex flex-wrap gap-2">
                        {SUPPLIER_CATEGORIES.map((cat) => {
                          const active = form.productCategories.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => toggleCategory(cat)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                                active
                                  ? 'bg-forest-600 text-white border-forest-600 shadow-xs'
                                  : 'bg-white/75 text-[#17251F] border-gray-200 hover:border-forest-300'
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                      {errors.productCategories && (
                        <p className="text-[11px] text-red-600 mt-1">{errors.productCategories}</p>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-white/60 border border-white/90 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <label className="label mb-0">Verification Documents (Optional)</label>
                          <p className="text-[11px] text-[#64746B]">
                            Upload GST certificate, trade license, or mandi registration (JPG, PNG, WebP, or PDF).
                          </p>
                        </div>
                        <label className="btn-secondary text-xs py-2 px-3.5 cursor-pointer inline-flex items-center gap-2">
                          <Upload className="w-3.5 h-3.5" />
                          {uploadingDocs ? 'Uploading...' : 'Upload Document'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            className="hidden"
                            onChange={handleDocUpload}
                            disabled={uploadingDocs}
                          />
                        </label>
                      </div>

                      {form.verificationDocumentUrls.length > 0 && (
                        <div className="space-y-2">
                          {form.verificationDocumentUrls.map((url, idx) => (
                            <div
                              key={url}
                              className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-gray-100 text-xs"
                            >
                              <button
                                type="button"
                                onClick={async () => {
                                  const token = await getAuthToken();
                                  const res = await fetch(`${getApiBase().replace(/\/api$/i, '')}${url}`, {
                                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                                  });
                                  if (!res.ok) {
                                    toast.error('Could not preview document');
                                    return;
                                  }
                                  const blob = await res.blob();
                                  const objUrl = URL.createObjectURL(blob);
                                  window.open(objUrl, '_blank', 'noopener,noreferrer');
                                }}
                                className="flex items-center gap-2 text-forest-700 font-medium truncate hover:underline"
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">Document {idx + 1}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setField(
                                    'verificationDocumentUrls',
                                    form.verificationDocumentUrls.filter((item) => item !== url),
                                  )
                                }
                                className="text-red-500 hover:text-red-700"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting || uploadingPhoto || uploadingDocs}
                  className="btn-primary w-full py-3.5 flex items-center justify-center gap-2 text-sm shadow-md"
                >
                  {submitting ? (
                    <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <>
                      {selectedRole === 'supplier' ? 'Submit for Admin Approval' : 'Complete Setup & Open Dashboard'}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
          </>
          )}
        </motion.div>
      </div>
    </div>
  );
}
