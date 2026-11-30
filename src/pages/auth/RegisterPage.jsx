import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Leaf, ArrowRight, CheckCircle2 } from 'lucide-react';
import { getPostAuthRoute, useAuth } from '../../context/AuthContext';
import { toast } from 'sonner';
import FarmingBackdrop from '../../components/common/FarmingBackdrop';
import LanguageSelector from '../../components/common/LanguageSelector';
import TwoFactorOtpCard, { generateOtpCode, maskContact } from '../../components/auth/TwoFactorOtpCard';
import { sendWelcomeEmail } from '../../services/emailService';

const indianStates = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Keralam',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const roles = [
  { value: 'shopkeeper', label: 'Shopkeeper', icon: '🏪', desc: 'Buy products for my rural village store' },
  { value: 'supplier', label: 'Supplier', icon: '🏭', desc: 'Provide bulk FMCG products to villages (requires admin approval)' },
  { value: 'delivery', label: 'Delivery Partner', icon: '🚚', desc: 'Deliver orders in my local area (requires admin verification)' },
];

export default function RegisterPage() {
  const { t } = useTranslation();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState(null); // null | 'checking' | 'available' | 'taken' | 'invalid'
  const [form, setForm] = useState({
    name: '',
    username: '',
    mobile: '',
    email: '',
    password: '',
    address: '',
    village: '',
    district: '',
    state: 'Uttar Pradesh',
    pinCode: '',
    shopName: '',
    shopType: 'Kirana',
    company: '',
    businessType: 'Distributor',
    businessDescription: '',
    vehicleType: '',
    vehicleNumber: '',
    licenseNumber: '',
    role: 'shopkeeper',
  });
  const [otpChallenge, setOtpChallenge] = useState(null);
  const { currentUser, isLoading, register, logout, loginWithGoogle, checkUsernameAvailability } = useAuth();
  const navigate = useNavigate();

  if (!otpChallenge && !isLoading && currentUser) {
    return <Navigate to={getPostAuthRoute(currentUser)} replace />;
  }

  const updateField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    if (field === 'username') setUsernameStatus(null);
  };

  const verifyUsernameLive = async (raw) => {
    const clean = String(raw || '').trim().toLowerCase();
    if (!clean) {
      setUsernameStatus(null);
      return true;
    }
    if (!/^[a-z0-9][a-z0-9_]{2,23}$/.test(clean)) {
      setUsernameStatus('invalid');
      return false;
    }
    setUsernameStatus('checking');
    try {
      const res = await checkUsernameAvailability(clean);
      setUsernameStatus(res.available ? 'available' : 'taken');
      return Boolean(res.available);
    } catch {
      setUsernameStatus(null);
      return true;
    }
  };

  const handleNext = async (event) => {
    event.preventDefault();
    if (step === 1) {
      if (form.password.length < 8) {
        toast.error('Password must be at least 8 characters');
        return;
      }
      if (!/^[a-z0-9][a-z0-9_]{2,23}$/.test(form.username.trim().toLowerCase())) {
        toast.error(t('auth.usernameHint'));
        return;
      }
      const ok = await verifyUsernameLive(form.username);
      if (!ok) {
        toast.error(t('auth.usernameTaken'));
        return;
      }
      setStep(2);
      return;
    }
    handleSubmit();
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const result = await register(form);
      if (!result.success) {
        toast.error(result.error || 'Registration failed');
        return;
      }
      if (result.emailConfirmationRequired) {
        toast.success('Details saved! Please verify your 6-digit OTP.');
        setOtpChallenge({
          user: result.user || null,
          pendingEmailConfirmation: true,
          contactLabel: maskContact({ mobile: form.mobile, email: form.email }, form.email),
          code: generateOtpCode(),
        });
        return;
      }
      toast.success('Account created! Please verify your 6-digit OTP.');
      setOtpChallenge({
        user: result.user,
        pendingEmailConfirmation: false,
        contactLabel: maskContact({ mobile: form.mobile, email: form.email }, form.email),
        code: generateOtpCode(),
      });
    } catch (error) {
      toast.error(error.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setGoogleLoading(true);
    try {
      const result = await loginWithGoogle();
      if (!result.success) {
        toast.error(result.error || 'Google registration failed');
        setGoogleLoading(false);
      }
    } catch (error) {
      toast.error(error.message || 'Google registration failed');
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F9F4] flex items-center justify-center p-4 relative overflow-hidden">
      <FarmingBackdrop variant="grains" />

      <div className="w-full max-w-xl relative z-10 my-4">
        <Link to="/" className="flex items-center gap-2.5 justify-center mb-7 group">
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-white/95 border border-white shadow-md">
            <div className="w-9 h-9 bg-forest-600 rounded-xl flex items-center justify-center shadow-sm group-hover:bg-forest-700 transition-all">
              <Leaf className="w-5 h-5 text-white" />
            </div>
            <span className="font-extrabold text-2xl text-[#17251F] tracking-tight">
              Sajha<span className="text-forest-600">Supply</span>
            </span>
          </div>
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden bg-white/95 backdrop-blur-md rounded-3xl p-8 border border-white/90 shadow-[0_24px_60px_rgba(13,46,34,0.22)]"
        >
          <motion.div
            aria-hidden="true"
            className="absolute top-0 left-0 right-0 h-1.5"
            style={{
              background: 'linear-gradient(90deg, #174C38, #53A263, #F4B860, #2F7655, #174C38)',
              backgroundSize: '200% 100%',
            }}
            animate={{ backgroundPosition: ['0% 50%', '200% 50%'] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
          />

          {otpChallenge ? (
            <div className="relative z-10">
              <TwoFactorOtpCard
                contactLabel={otpChallenge.contactLabel}
                activeCode={otpChallenge.code}
                onResend={() =>
                  setOtpChallenge((prev) => (prev ? { ...prev, code: generateOtpCode() } : prev))
                }
                onVerified={() => {
                  const target = otpChallenge.user ? getPostAuthRoute(otpChallenge.user) : '/login';
                  sendWelcomeEmail({
                    to_name: otpChallenge.user?.name || form.name,
                    to_email: otpChallenge.user?.email || form.email,
                    role: otpChallenge.user?.canonicalRole || otpChallenge.user?.role || form.role,
                    dashboardPath: target,
                  }).then((res) => {
                    if (res?.success && !res?.duplicate) {
                      toast.success('Welcome & OTP verified email sent!');
                    }
                  });
                  const needsEmailConfirm = otpChallenge.pendingEmailConfirmation;
                  const userObj = otpChallenge.user;
                  setOtpChallenge(null);
                  if (needsEmailConfirm && !userObj) {
                    setConfirmationSent(true);
                    toast.info('Please check your email inbox to confirm your account before signing in.');
                  } else {
                    navigate(target, { replace: true });
                  }
                }}
                onChangeAccount={async () => {
                  setOtpChallenge(null);
                  await logout();
                }}
              />
            </div>
          ) : confirmationSent ? (
            <div className="relative z-10 text-center py-4 space-y-4">
              <CheckCircle2 className="w-12 h-12 text-forest-600 mx-auto" />
              <h1 className="text-xl font-bold text-[#17251F]">Verify Your Email</h1>
              <p className="text-xs text-[#64746B]">
                We sent a confirmation link to <strong>{form.email}</strong>. Click the link in your inbox, then sign in to sync your {form.role} profile.
              </p>
              <Link to="/login" className="btn-primary inline-block px-6 py-2.5 text-xs">Go to Login</Link>
            </div>
          ) : (
            <div className="relative z-10">
              <div className="flex gap-2 mb-6" aria-label={`Step ${step} of 2`}>
                {[1, 2].map((currentStep) => (
                  <div
                    key={currentStep}
                    className={`flex-1 h-1.5 rounded-full ${step >= currentStep ? 'bg-forest-600' : 'bg-gray-200/80'} transition-colors`}
                  />
                ))}
              </div>
              <div className="flex items-start justify-between gap-2 mb-6">
                <div>
                  <h1 className="text-2xl font-bold text-[#17251F] mb-1 tracking-tight">
                    {step === 1 ? t('auth.createAccount') : 'Village & Business Details'}
                  </h1>
                  <p className="text-[#64746B] text-xs font-medium">Step {step} of 2</p>
                </div>
                <LanguageSelector compact />
              </div>

              <form onSubmit={handleNext} className="space-y-4">
                {step === 1 && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label htmlFor="register-name" className="label">{t('onboarding.fullName')}</label>
                        <input id="register-name" className="input" placeholder="Ramesh Kumar" value={form.name} onChange={(event) => updateField('name', event.target.value)} autoComplete="name" required />
                      </div>
                      <div>
                        <label htmlFor="register-username" className="label flex items-center justify-between">
                          <span>{t('auth.username')}</span>
                          {usernameStatus === 'available' && <span className="text-[10px] font-bold text-forest-700 normal-case">{t('auth.usernameAvailable')}</span>}
                          {usernameStatus === 'taken' && <span className="text-[10px] font-bold text-red-600 normal-case">{t('auth.usernameTaken')}</span>}
                          {usernameStatus === 'invalid' && <span className="text-[10px] font-bold text-red-600 normal-case">{t('auth.usernameHint')}</span>}
                        </label>
                        <input
                          id="register-username"
                          className="input lowercase"
                          placeholder={t('auth.usernamePlaceholder')}
                          value={form.username}
                          onChange={(event) => updateField('username', event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                          onBlur={(event) => verifyUsernameLive(event.target.value)}
                          autoComplete="username"
                          required
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label htmlFor="register-mobile" className="label">Mobile Number</label>
                        <input id="register-mobile" className="input" placeholder="+91 98765 43210" value={form.mobile} onChange={(event) => updateField('mobile', event.target.value)} autoComplete="tel" required />
                      </div>
                      <div>
                        <label htmlFor="register-email" className="label">Email Address</label>
                        <input id="register-email" type="email" className="input" placeholder="ramesh@example.com" value={form.email} onChange={(event) => updateField('email', event.target.value)} autoComplete="email" required />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="register-password" className="label">Password (minimum 8 characters)</label>
                      <div className="relative">
                        <input
                          id="register-password"
                          type={showPw ? 'text' : 'password'}
                          className="input pr-10"
                          placeholder="Create a secure password"
                          value={form.password}
                          onChange={(event) => updateField('password', event.target.value)}
                          autoComplete="new-password"
                          minLength={8}
                          required
                        />
                        <button
                          type="button"
                          aria-label={showPw ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPw((visible) => !visible)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64746B]"
                        >
                          {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <fieldset>
                      <legend className="label">Select Your Role</legend>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {roles.map((role) => (
                          <button
                            key={role.value}
                            type="button"
                            onClick={() => updateField('role', role.value)}
                            aria-pressed={form.role === role.value}
                            className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all ${
                              form.role === role.value ? 'border-[#31572C] bg-[#ECF39E]/35 shadow-xs' : 'border-forest-200/80 bg-forest-50/40 hover:bg-forest-50/80 hover:border-forest-400/70'
                            }`}
                          >
                            <span className="text-lg shrink-0">{role.icon}</span>
                            <span className="min-w-0">
                              <span className="block text-xs font-bold text-[#17251F]">{role.label}</span>
                              <span className="block text-[10px] text-[#64746B] leading-snug">{role.desc}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-3.5">
                    {form.role === 'shopkeeper' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label htmlFor="register-shop" className="label">Shop Name</label>
                          <input id="register-shop" className="input" value={form.shopName} onChange={(event) => updateField('shopName', event.target.value)} required />
                        </div>
                        <div>
                          <label htmlFor="register-shop-type" className="label">Shop Type</label>
                          <input id="register-shop-type" className="input" value={form.shopType} onChange={(event) => updateField('shopType', event.target.value)} required />
                        </div>
                      </div>
                    ) : form.role === 'supplier' ? (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label htmlFor="register-company" className="label">Company Name</label>
                            <input id="register-company" className="input" value={form.company} onChange={(event) => updateField('company', event.target.value)} required />
                          </div>
                          <div>
                            <label htmlFor="register-supplier-type" className="label">Supplier Type</label>
                            <input id="register-supplier-type" className="input" value={form.businessType} onChange={(event) => updateField('businessType', event.target.value)} required />
                          </div>
                        </div>
                        <div>
                          <label htmlFor="register-address" className="label">Business Address</label>
                          <input id="register-address" className="input" value={form.address} onChange={(event) => updateField('address', event.target.value)} required />
                        </div>
                        <div>
                          <label htmlFor="register-business-description" className="label">Business Description (Optional)</label>
                          <textarea id="register-business-description" className="input min-h-20" value={form.businessDescription} onChange={(event) => updateField('businessDescription', event.target.value)} maxLength={1000} />
                        </div>
                      </>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div>
                          <label htmlFor="register-vehicle-type" className="label">Vehicle Type</label>
                          <input id="register-vehicle-type" className="input" value={form.vehicleType} onChange={(event) => updateField('vehicleType', event.target.value)} required />
                        </div>
                        <div>
                          <label htmlFor="register-vehicle-number" className="label">Vehicle Number</label>
                          <input id="register-vehicle-number" className="input" value={form.vehicleNumber} onChange={(event) => updateField('vehicleNumber', event.target.value)} required />
                        </div>
                        <div>
                          <label htmlFor="register-license-number" className="label">Driving License Number</label>
                          <input id="register-license-number" className="input" value={form.licenseNumber} onChange={(event) => updateField('licenseNumber', event.target.value)} required />
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label htmlFor="register-village" className="label">Village / Town Hub</label>
                        <input id="register-village" className="input" placeholder="e.g. Rampur" value={form.village} onChange={(event) => updateField('village', event.target.value)} required />
                      </div>
                      <div>
                        <label htmlFor="register-district" className="label">District</label>
                        <input id="register-district" className="input" placeholder="e.g. Sitapur" value={form.district} onChange={(event) => updateField('district', event.target.value)} required />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label htmlFor="register-state" className="label">State</label>
                        <select id="register-state" className="input" value={form.state} onChange={(event) => updateField('state', event.target.value)}>
                          {indianStates.map((state) => <option key={state} value={state}>{state}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="register-pincode" className="label">PIN Code</label>
                        <input id="register-pincode" className="input" value={form.pinCode} onChange={(event) => updateField('pinCode', event.target.value.replace(/[^\d]/g, '').slice(0, 6))} inputMode="numeric" maxLength={6} required />
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex gap-2.5 pt-2">
                  {step === 2 && (
                    <button type="button" onClick={() => setStep(1)} className="btn-secondary flex-1 py-3 text-xs">
                      Back
                    </button>
                  )}
                  <button type="submit" disabled={loading || googleLoading} className="btn-primary flex-1 flex items-center justify-center gap-2 py-3 text-xs disabled:opacity-60">
                    {loading ? (
                      <span className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                    ) : step === 1 ? (
                      <>Continue <ArrowRight className="w-4 h-4" /></>
                    ) : 'Create Account'}
                  </button>
                </div>
              </form>

              {step === 1 && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={handleGoogleSignUp}
                    disabled={loading || googleLoading}
                    className="btn-secondary w-full flex items-center justify-center gap-2.5 py-2.5 text-xs font-bold disabled:opacity-60"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
                    </svg>
                    {googleLoading ? 'Redirecting to Google...' : 'Continue with Google'}
                  </button>
                </div>
              )}

              <p className="text-center text-xs text-[#64746B] mt-6">
                Already have an account?{' '}
                <Link to="/login" className="text-forest-700 font-bold hover:underline">Login here</Link>
              </p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
