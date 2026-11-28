import User from '../models/User.js';
import RevokedToken from '../models/RevokedToken.js';
import { isDemoModeEnabled } from '../utils/demoConfig.js';
import { storageService } from '../services/storageService.js';
import { isUserProfileComplete } from '../utils/userStatus.js';

const DEMO_ACCOUNT_META = [
  { role: 'shopkeeper', label: 'Supabase Shopkeeper Demo', shortLabel: 'Shopkeeper', email: 'shopkeeper@sajhasupply.demo', icon: '🏪' },
  { role: 'supplier', label: 'Supabase Supplier Demo', shortLabel: 'Supplier', email: 'supplier@sajhasupply.demo', icon: '🏭' },
  { role: 'delivery', label: 'Supabase Delivery Demo', shortLabel: 'Delivery Partner', email: 'delivery@sajhasupply.demo', icon: '🚛' },
  { role: 'admin', label: 'Supabase Admin Demo', shortLabel: 'Admin', email: 'admin@sajhasupply.demo', icon: '⚙️' },
];

const PUBLIC_SELF_ROLES = new Set(['shopkeeper', 'supplier']);
const PIN_CODE_REGEX = /^[1-9]\d{5}$/;
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i;

function normalizeIndianMobile(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

function isValidIndianMobile(raw) {
  const mobile = normalizeIndianMobile(raw);
  return /^[6-9]\d{9}$/.test(mobile);
}

function getTrustedClaimsName(claims, fallbackEmail) {
  const metadataName =
    claims.userMetadata?.full_name ||
    claims.userMetadata?.name ||
    claims.userMetadata?.given_name ||
    '';
  const base = String(metadataName || '').trim() || (fallbackEmail ? fallbackEmail.split('@')[0] : 'SajhaSupply User');
  return base.slice(0, 100);
}

function getTrustedClaimsPhoto(claims) {
  return String(claims.userMetadata?.avatar_url || claims.userMetadata?.picture || '').trim();
}

export function publicUser(user) {
  const initials = (user.name || 'SS')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'SS';

  const completed = isUserProfileComplete(user);

  return {
    id: user.id || user._id?.toString(),
    supabaseUserId: user.supabaseUserId || null,
    authProvider: user.authProvider || 'supabase',
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    mobile: user.phone || '',
    address: user.address || '',
    village: user.village || '',
    district: user.district || '',
    state: user.state || '',
    pinCode: user.pinCode || '',
    role: user.role || null,
    profileCompleted: completed,
    accountStatus: user.accountStatus || (user.isSuspended ? 'suspended' : 'active'),
    shopName: user.shopName || '',
    shopType: user.shopType || '',
    company: user.company || '',
    businessType: user.businessType || '',
    gstNumber: user.gstNumber || '',
    productCategories: Array.isArray(user.productCategories) ? user.productCategories : [],
    profilePhotoUrl: user.profilePhotoUrl || '',
    verificationDocumentUrls: Array.isArray(user.verificationDocumentUrls) ? user.verificationDocumentUrls : [],
    location: user.location || '',
    supplierDescription: user.supplierDescription || '',
    minOrderValue: user.minOrderValue || 0,
    deliveryDays: user.deliveryDays || 3,
    vehicleType: user.vehicleType || '',
    vehicleNumber: user.vehicleNumber || '',
    licenseNumber: user.licenseNumber || '',
    rating: user.rating ?? 4.5,
    completedDeliveries: user.completedDeliveries ?? 0,
    isEmailVerified: Boolean(user.isEmailVerified),
    verificationStatus: user.verificationStatus || 'pending',
    isVerified: user.verificationStatus === 'verified',
    isSuspended: Boolean(user.isSuspended),
    suspensionReason: user.suspensionReason || '',
    isDemo: Boolean(user.isDemo),
    demoRestricted: Boolean(user.demoRestricted),
    notificationPreferences: user.notificationPreferences || {
      inApp: true,
      email: true,
      push: true,
      orderUpdates: true,
      groupUpdates: true,
      stockAlerts: true,
    },
    avatar: initials,
    createdAt: user.createdAt,
  };
}

async function resolveOrCreateUserFromSupabase(claims, { requestedRole = null, body = {} } = {}) {
  const sub = claims.sub;
  const email = (claims.email || '').toLowerCase().trim();
  if (!email) {
    return { errorStatus: 400, errorMessage: 'Verified Supabase token must include an email address' };
  }

  if (requestedRole === 'admin' || requestedRole === 'delivery') {
    return {
      errorStatus: 403,
      errorMessage: 'Public self-registration is restricted to Shopkeeper and Supplier roles.',
    };
  }

  // 1. Existing profile already linked to this Supabase user
  let user = await User.findOne({ supabaseUserId: sub });
  if (user) {
    if (user.isSuspended || user.accountStatus === 'suspended' || user.accountStatus === 'disabled') {
      return { errorStatus: 403, errorMessage: user.suspensionReason || 'Your account is disabled or suspended' };
    }
    if (claims.emailVerified && !user.isEmailVerified) {
      user.isEmailVerified = true;
    }
    if (!user.name && (body.name || claims.userMetadata?.full_name || claims.userMetadata?.name)) {
      user.name = (body.name || getTrustedClaimsName(claims, email)).trim().slice(0, 100);
    }
    const claimsPhoto = getTrustedClaimsPhoto(claims);
    if (!user.profilePhotoUrl && claimsPhoto) {
      user.profilePhotoUrl = claimsPhoto;
    }
    await user.save();
    return { user, created: false, linkedLegacy: false };
  }

  // 2. Check existing legacy account by verified email (safe migration without overwriting role)
  const existingByEmail = await User.findOne({ email });
  if (existingByEmail) {
    if (existingByEmail.supabaseUserId && existingByEmail.supabaseUserId !== sub) {
      return {
        errorStatus: 409,
        errorMessage: 'An account with this email is already linked to a different authentication identity.',
      };
    }
    if (!claims.emailVerified) {
      return {
        errorStatus: 403,
        errorCode: 'EMAIL_VERIFICATION_REQUIRED_TO_LINK',
        errorMessage: 'Verify your email in Supabase before linking to an existing SajhaSupply account.',
      };
    }
    if (existingByEmail.isSuspended || existingByEmail.accountStatus === 'suspended' || existingByEmail.accountStatus === 'disabled') {
      return {
        errorStatus: 403,
        errorMessage: existingByEmail.suspensionReason || 'This account is suspended or disabled.',
      };
    }

    existingByEmail.supabaseUserId = sub;
    existingByEmail.authProvider = 'supabase';
    existingByEmail.isEmailVerified = true;
    if (existingByEmail.profileCompleted === undefined && existingByEmail.role) {
      existingByEmail.profileCompleted = true;
    }
    const claimsPhoto = getTrustedClaimsPhoto(claims);
    if (!existingByEmail.profilePhotoUrl && claimsPhoto) {
      existingByEmail.profilePhotoUrl = claimsPhoto;
    }
    await existingByEmail.save();
    return { user: existingByEmail, created: false, linkedLegacy: true };
  }

  // 3. Provision a new MongoDB profile atomically (race-safe on E11000 duplicate callbacks)
  const explicitPublicRole = PUBLIC_SELF_ROLES.has(requestedRole) ? requestedRole : null;
  const displayName = (body.name || getTrustedClaimsName(claims, email)).trim().slice(0, 100);
  const profilePhotoUrl = String(body.profilePhotoUrl || getTrustedClaimsPhoto(claims) || '').trim();

  const payload = explicitPublicRole
    ? {
        supabaseUserId: sub,
        authProvider: 'supabase',
        name: displayName,
        email,
        phone: body.phone || claims.phone || '',
        address: body.address || '',
        village: body.village || '',
        district: body.district || '',
        state: body.state || '',
        pinCode: body.pinCode || '',
        shopName: body.shopName || '',
        shopType: body.shopType || '',
        company: body.company || '',
        businessType: body.businessType || '',
        gstNumber: body.gstNumber || '',
        productCategories: Array.isArray(body.productCategories) ? body.productCategories : [],
        profilePhotoUrl,
        verificationDocumentUrls: Array.isArray(body.verificationDocumentUrls) ? body.verificationDocumentUrls : [],
        location: [body.village, body.district, body.state].filter(Boolean).join(', '),
        role: explicitPublicRole,
        profileCompleted: true,
        accountStatus: explicitPublicRole === 'supplier' ? 'pending' : 'active',
        verificationStatus: explicitPublicRole === 'supplier' ? 'pending' : 'verified',
        isEmailVerified: Boolean(claims.emailVerified),
      }
    : {
        // First-time OAuth user: never auto-assign shopkeeper; require /complete-profile
        supabaseUserId: sub,
        authProvider: 'supabase',
        name: displayName,
        email,
        phone: claims.phone || '',
        profilePhotoUrl,
        role: null,
        profileCompleted: false,
        accountStatus: 'pending_profile',
        verificationStatus: 'pending',
        isEmailVerified: Boolean(claims.emailVerified),
      };

  try {
    user = await User.create(payload);
    return { user, created: true, linkedLegacy: false };
  } catch (err) {
    // Handle concurrent simultaneous OAuth callback race cleanly
    if (err?.code === 11000) {
      const winner = (await User.findOne({ supabaseUserId: sub })) || (await User.findOne({ email }));
      if (winner) {
        return { user: winner, created: false, linkedLegacy: false };
      }
    }
    throw err;
  }
}

export async function syncProfile(req, res) {
  const requestedRole = req.body?.role ?? null;
  const result = await resolveOrCreateUserFromSupabase(req.supabaseClaims, {
    requestedRole,
    body: req.body || {},
  });

  if (result.errorStatus) {
    return res.status(result.errorStatus).json({
      success: false,
      ...(result.errorCode ? { code: result.errorCode } : {}),
      message: result.errorMessage,
    });
  }

  return res.status(result.created ? 201 : 200).json({
    success: true,
    message: result.linkedLegacy
      ? 'Existing SajhaSupply account linked to Supabase identity'
      : result.created
      ? 'SajhaSupply profile created'
      : 'Profile synchronized',
    data: {
      user: publicUser(result.user),
      created: result.created,
      linkedLegacy: result.linkedLegacy,
      profileCompleted: isUserProfileComplete(result.user),
    },
  });
}

export async function completeProfile(req, res) {
  const claims = req.supabaseClaims;
  const requestedRole = String(req.body?.role || '').trim();

  if (requestedRole === 'admin' || requestedRole === 'delivery') {
    return res.status(403).json({
      success: false,
      code: 'INVALID_ROLE_SELECTION',
      message: 'Public onboarding only permits Shopkeeper or Supplier role selection.',
    });
  }
  if (!PUBLIC_SELF_ROLES.has(requestedRole)) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_ROLE_SELECTION',
      message: 'Please select either Shopkeeper or Supplier role.',
    });
  }

  // Ensure user record exists / is safely linked without assigning role yet
  const ensured = await resolveOrCreateUserFromSupabase(claims, { requestedRole: null, body: {} });
  if (ensured.errorStatus) {
    return res.status(ensured.errorStatus).json({
      success: false,
      ...(ensured.errorCode ? { code: ensured.errorCode } : {}),
      message: ensured.errorMessage,
    });
  }

  const user = ensured.user;
  if (isUserProfileComplete(user)) {
    return res.status(403).json({
      success: false,
      code: 'PROFILE_ALREADY_COMPLETED',
      message: 'Your profile is already completed. Role cannot be changed after registration.',
    });
  }

  const name = String(req.body?.name || '').trim();
  const phoneRaw = String(req.body?.phone || req.body?.mobile || '').trim();
  const address = String(req.body?.address || '').trim();
  const village = String(req.body?.village || req.body?.city || '').trim();
  const district = String(req.body?.district || '').trim();
  const state = String(req.body?.state || '').trim();
  const pinCode = String(req.body?.pinCode || '').trim();
  const gstNumber = String(req.body?.gstNumber || '').trim().toUpperCase();
  const profilePhotoUrl = String(req.body?.profilePhotoUrl || user.profilePhotoUrl || '').trim();

  if (name.length < 2) {
    return res.status(400).json({ success: false, message: 'Full name is required (min 2 characters).' });
  }
  if (!isValidIndianMobile(phoneRaw)) {
    return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit Indian mobile number.' });
  }
  if (address.length < 5) {
    return res.status(400).json({ success: false, message: 'Full street/shop address is required (min 5 characters).' });
  }
  if (village.length < 2) {
    return res.status(400).json({ success: false, message: 'Village or city is required.' });
  }
  if (district.length < 2) {
    return res.status(400).json({ success: false, message: 'District is required.' });
  }
  if (state.length < 2) {
    return res.status(400).json({ success: false, message: 'State is required.' });
  }
  if (!PIN_CODE_REGEX.test(pinCode)) {
    return res.status(400).json({ success: false, message: 'Please enter a valid 6-digit PIN code.' });
  }
  if (gstNumber && !GST_REGEX.test(gstNumber)) {
    return res.status(400).json({ success: false, message: 'Please enter a valid 15-character GSTIN or leave it blank.' });
  }

  if (requestedRole === 'shopkeeper') {
    const shopName = String(req.body?.shopName || '').trim();
    const shopType = String(req.body?.shopType || '').trim();
    if (shopName.length < 2) {
      return res.status(400).json({ success: false, message: 'Shop name is required.' });
    }
    if (shopType.length < 2) {
      return res.status(400).json({ success: false, message: 'Shop type is required.' });
    }

    user.role = 'shopkeeper';
    user.shopName = shopName;
    user.shopType = shopType;
    user.accountStatus = 'active';
    user.verificationStatus = 'verified';
    user.profilePhotoUrl = profilePhotoUrl;
  } else {
    const company = String(req.body?.company || '').trim();
    const businessType = String(req.body?.businessType || '').trim();
    const productCategories = Array.isArray(req.body?.productCategories)
      ? req.body.productCategories.map((c) => String(c || '').trim()).filter(Boolean)
      : [];
    const verificationDocumentUrls = Array.isArray(req.body?.verificationDocumentUrls)
      ? req.body.verificationDocumentUrls.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 5)
      : [];

    if (company.length < 2) {
      return res.status(400).json({ success: false, message: 'Company or business name is required.' });
    }
    if (businessType.length < 2) {
      return res.status(400).json({ success: false, message: 'Business type is required.' });
    }
    if (productCategories.length === 0) {
      return res.status(400).json({ success: false, message: 'Select at least one product category supplied.' });
    }

    user.role = 'supplier';
    user.company = company;
    user.businessType = businessType;
    user.productCategories = [...new Set(productCategories)];
    user.verificationDocumentUrls = verificationDocumentUrls;
    user.accountStatus = 'pending';
    user.verificationStatus = 'pending';
  }

  user.name = name.slice(0, 100);
  user.phone = normalizeIndianMobile(phoneRaw);
  user.address = address;
  user.village = village;
  user.district = district;
  user.state = state;
  user.pinCode = pinCode;
  user.gstNumber = gstNumber;
  user.location = `${village}, ${district}, ${state}`;
  user.profileCompleted = true;
  if (claims.emailVerified) {
    user.isEmailVerified = true;
  }

  await user.save();

  return res.json({
    success: true,
    message:
      user.role === 'supplier'
        ? 'Supplier profile submitted and pending admin approval'
        : 'Shopkeeper profile completed successfully',
    data: {
      user: publicUser(user),
    },
  });
}

export async function uploadOnboardingMedia(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file uploaded' });
  }
  const kind = req.body?.kind === 'verification_doc' ? 'verification_doc' : 'profile_photo';
  if (kind === 'profile_photo' && !req.file.mimetype.startsWith('image/')) {
    return res.status(400).json({ success: false, message: 'Profile photo must be an image file (JPEG, PNG, WebP, GIF).' });
  }
  const folder = kind === 'verification_doc' ? 'verification-docs' : 'profiles';
  const stored = await storageService.saveUploadedFile(req.file, folder);
  return res.status(201).json({
    success: true,
    message: 'File uploaded successfully',
    data: stored,
  });
}

export async function getDemoAccounts(req, res) {
  if (!isDemoModeEnabled()) {
    return res.json({ success: true, message: 'Supabase demo mode disabled', data: { enabled: false, accounts: [] } });
  }
  const demoUsers = await User.find({ isDemo: true, supabaseUserId: { $exists: true, $ne: null } })
    .select('role name email')
    .lean();
  const byRole = new Map(demoUsers.map((entry) => [entry.role, entry]));
  const accounts = DEMO_ACCOUNT_META
    .filter((item) => byRole.has(item.role))
    .map((item) => ({
      ...item,
      name: byRole.get(item.role).name,
      email: byRole.get(item.role).email,
    }));

  res.json({ success: true, message: 'Supabase demo accounts fetched', data: { enabled: true, accounts } });
}

export async function logout(req, res) {
  const { jti, exp } = req.supabaseClaims || {};
  if (jti && exp) {
    await RevokedToken.updateOne(
      { jti },
      { $setOnInsert: { jti, userId: req.user._id, expiresAt: new Date(exp * 1000) } },
      { upsert: true },
    );
  }
  res.json({ success: true, message: 'Logged out successfully', data: null });
}

export function me(req, res) {
  res.json({ success: true, message: 'Current user fetched successfully', data: publicUser(req.user) });
}

export async function updateProfile(req, res) {
  if (req.body.role !== undefined && req.body.role !== req.user.role) {
    return res.status(403).json({
      success: false,
      code: 'ROLE_IMMUTABLE',
      message: 'Role cannot be changed after registration.',
    });
  }

  const allowed = [
    'name',
    'phone',
    'address',
    'village',
    'district',
    'state',
    'pinCode',
    'shopName',
    'shopType',
    'company',
    'businessType',
    'gstNumber',
    'productCategories',
    'profilePhotoUrl',
    'verificationDocumentUrls',
    'location',
    'supplierDescription',
    'minOrderValue',
    'deliveryDays',
    'vehicleType',
    'vehicleNumber',
    'licenseNumber',
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) req.user[key] = req.body[key];
  }
  if (req.body.mobile !== undefined && req.body.phone === undefined) {
    req.user.phone = req.body.mobile;
  }
  if (req.body.notificationPreferences && typeof req.body.notificationPreferences === 'object') {
    req.user.notificationPreferences = {
      ...(req.user.notificationPreferences?.toObject?.() || req.user.notificationPreferences || {}),
      ...req.body.notificationPreferences,
    };
  }
  await req.user.save();
  res.json({ success: true, message: 'Profile updated successfully', data: publicUser(req.user) });
}

export async function registerPushToken(req, res) {
  const { token, platform = 'android' } = req.body;
  const existing = req.user.pushTokens.find((entry) => entry.token === token);
  if (existing) {
    existing.platform = platform;
    existing.updatedAt = new Date();
  } else {
    req.user.pushTokens.push({ token, platform, updatedAt: new Date() });
  }
  await req.user.save();
  res.json({ success: true, message: 'Push token registered', data: null });
}
