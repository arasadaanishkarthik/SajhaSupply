import path from 'node:path';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import RevokedToken from '../models/RevokedToken.js';
import { isDemoModeEnabled } from '../utils/demoConfig.js';
import { getUploadRoot, storageService } from '../services/storageService.js';
import { getSupabaseConfig } from '../services/supabaseJwt.js';
import { signLocalUserToken } from '../middleware/auth.js';
import { assertValidUploadedBuffer } from '../middleware/upload.js';
import { recordAudit } from '../services/auditService.js';
import { isUserProfileComplete } from '../utils/userStatus.js';
import { CANONICAL_ROLES, getEffectivePermissions, normalizeRole } from '../config/permissions.js';

const ADMIN_EMAILS = new Set(['noreplys.sajhasupply@gmail.com']);

const DEMO_ACCOUNT_META = [
  { role: 'shopkeeper', label: 'Supabase Shopkeeper Demo', shortLabel: 'Shopkeeper', email: 'shopkeeper@sajhasupply.demo', icon: '🏪' },
  { role: 'supplier', label: 'Supabase Supplier Demo', shortLabel: 'Supplier', email: 'supplier@sajhasupply.demo', icon: '🏭' },
  { role: 'delivery', label: 'Supabase Delivery Demo', shortLabel: 'Delivery Partner', email: 'delivery@sajhasupply.demo', icon: '🚛' },
  { role: 'moderator', label: 'Supabase Moderator Demo', shortLabel: 'Moderator', email: 'moderator@sajhasupply.demo', icon: '🛡️' },
  { role: 'admin', label: 'Supabase Admin Demo', shortLabel: 'Admin', email: 'admin@sajhasupply.demo', icon: '⚙️' },
  { role: 'super_admin', label: 'Supabase Super Admin Demo', shortLabel: 'Super Admin', email: 'superadmin@sajhasupply.demo', icon: '👑' },
];

const PUBLIC_SELF_ROLES = new Set(['shopkeeper', 'supplier', 'buyer', 'producer']);
const PUBLIC_REGISTRATION_ROLES = new Set(['shopkeeper', 'supplier', 'buyer', 'producer', 'delivery']);
const ALLOWED_LANGUAGES = new Set(['en', 'te', 'hi']);
const USERNAME_REGEX = /^[a-z0-9][a-z0-9_]{2,23}$/;
const PIN_CODE_REGEX = /^[1-9]\d{5}$/;
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i;

let customPasswordAuthForTest = null;

export function setPasswordAuthForTest(fn) {
  customPasswordAuthForTest = fn;
}

export function normalizeUsername(raw) {
  return String(raw || '').trim().toLowerCase();
}

export function isValidUsername(raw) {
  return USERNAME_REGEX.test(normalizeUsername(raw));
}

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

async function ensureUniqueUsername(candidate, excludeUserId = null) {
  const normalized = normalizeUsername(candidate);
  if (!normalized) return null;
  if (!isValidUsername(normalized)) {
    const err = new Error('Username must be 3–24 characters using lowercase letters, numbers, or underscores.');
    err.status = 400;
    throw err;
  }
  const query = { username: normalized };
  if (excludeUserId) query._id = { $ne: excludeUserId };
  const taken = await User.exists(query);
  if (taken) {
    const err = new Error('That username is already taken.');
    err.status = 409;
    throw err;
  }
  return normalized;
}

async function syncUsernameToSupabaseAdmin(supabaseUserId, username) {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey || !supabaseUserId || !username) return;
  try {
    const { url } = getSupabaseConfig();
    await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(supabaseUserId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
      },
      body: JSON.stringify({
        user_metadata: { username },
      }),
    });
  } catch {
    // Non-fatal; frontend session also updates Supabase user_metadata via updateUser
  }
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
    username: user.username || null,
    preferredLanguage: ALLOWED_LANGUAGES.has(user.preferredLanguage) ? user.preferredLanguage : 'en',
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
    canonicalRole: normalizeRole(user.role),
    permissions: getEffectivePermissions(user),
    profileCompleted: completed,
    accountStatus: user.accountStatus || (user.isSuspended ? 'suspended' : 'active'),
    shopName: user.shopName || '',
    shopType: user.shopType || '',
    ...(user.businessProfile ? { businessProfile: user.businessProfile.toObject?.() || user.businessProfile } : {}),
    ...(user.supplierProfile ? { supplierProfile: user.supplierProfile.toObject?.() || user.supplierProfile } : {}),
    ...(user.deliveryProfile ? { deliveryProfile: user.deliveryProfile.toObject?.() || user.deliveryProfile } : {}),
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

  if (['admin', 'super_admin', 'moderator', 'delivery'].includes(requestedRole)) {
    return {
      errorStatus: 403,
      errorMessage: 'Public self-registration is restricted to Buyer/Shopkeeper and Producer/Supplier roles.',
    };
  }

  const candidateUsername = body.username ?? claims.userMetadata?.username;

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
    if (!user.username && candidateUsername && isValidUsername(candidateUsername)) {
      const normalized = normalizeUsername(candidateUsername);
      const taken = await User.exists({ username: normalized, _id: { $ne: user._id } });
      if (!taken) user.username = normalized;
    }
    if (body.preferredLanguage && ALLOWED_LANGUAGES.has(body.preferredLanguage)) {
      user.preferredLanguage = body.preferredLanguage;
    }
    await user.save();
    // Admin email auto-assignment for existing-by-sub user
    if (ADMIN_EMAILS.has((email || '').toLowerCase())) {
      user.role = 'admin';
      user.profileCompleted = true;
      user.accountStatus = 'active';
      user.verificationStatus = 'verified';
      await user.save();
    }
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
    if (!existingByEmail.username && candidateUsername && isValidUsername(candidateUsername)) {
      const normalized = normalizeUsername(candidateUsername);
      const taken = await User.exists({ username: normalized, _id: { $ne: existingByEmail._id } });
      if (!taken) existingByEmail.username = normalized;
    }
    await existingByEmail.save();
    // Admin email auto-assignment for legacy-linked user
    if (ADMIN_EMAILS.has((email || '').toLowerCase())) {
      existingByEmail.role = 'admin';
      existingByEmail.profileCompleted = true;
      existingByEmail.accountStatus = 'active';
      existingByEmail.verificationStatus = 'verified';
      await existingByEmail.save();
    }
    return { user: existingByEmail, created: false, linkedLegacy: true };
  }

  // 3. Provision a new MongoDB profile atomically (race-safe on E11000 duplicate callbacks)
  let validatedUsername;
  if (candidateUsername) {
    try {
      validatedUsername = await ensureUniqueUsername(candidateUsername);
    } catch (err) {
      return { errorStatus: err.status || 400, errorMessage: err.message };
    }
  }

  const explicitPublicRole = PUBLIC_SELF_ROLES.has(requestedRole) ? requestedRole : null;
  const displayName = (body.name || getTrustedClaimsName(claims, email)).trim().slice(0, 100);
  const profilePhotoUrl = String(body.profilePhotoUrl || getTrustedClaimsPhoto(claims) || '').trim();
  const preferredLanguage = ALLOWED_LANGUAGES.has(body.preferredLanguage) ? body.preferredLanguage : 'en';

  const payload = explicitPublicRole
    ? {
        supabaseUserId: sub,
        authProvider: 'supabase',
        ...(validatedUsername ? { username: validatedUsername } : {}),
        preferredLanguage,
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
        supabaseUserId: sub,
        authProvider: 'supabase',
        ...(validatedUsername ? { username: validatedUsername } : {}),
        preferredLanguage,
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
    // Admin email gets admin role regardless of what was submitted
    if (ADMIN_EMAILS.has((email || '').toLowerCase())) {
      user.role = 'admin';
      user.profileCompleted = true;
      user.accountStatus = 'active';
      user.isVerified = true;
      await user.save();
    }
    return { user, created: true, linkedLegacy: false };
  } catch (err) {
    if (err?.code === 11000) {
      if (err.keyPattern?.username) {
        return { errorStatus: 409, errorMessage: 'That username is already taken.' };
      }
      const winner = (await User.findOne({ supabaseUserId: sub })) || (await User.findOne({ email }));
      if (winner) {
        return { user: winner, created: false, linkedLegacy: false };
      }
    }
    throw err;
  }
}

export async function checkUsernameAvailability(req, res) {
  const raw = req.query.username || '';
  const normalized = normalizeUsername(raw);
  if (!isValidUsername(normalized)) {
    return res.json({
      success: true,
      message: 'Username checked',
      data: {
        username: normalized,
        valid: false,
        available: false,
        reason: 'Use 3–24 lowercase letters, numbers, or underscores.',
      },
    });
  }
  const taken = await User.exists({ username: normalized });
  return res.json({
    success: true,
    message: 'Username checked',
    data: {
      username: normalized,
      valid: true,
      available: !taken,
    },
  });
}

async function authenticateWithSupabasePassword(email, password) {
  if (customPasswordAuthForTest) {
    return customPasswordAuthForTest(email, password);
  }
  const { url } = getSupabaseConfig();
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    'sb_publishable_klpYo5GLsCyquaDHRGihKQ_LydmlkNb';

  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: publishableKey,
    },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data?.access_token) return null;
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_in: data.expires_in,
  };
}

export async function loginWithUsername(req, res) {
  const rawIdentifier = String(req.body?.identifier || req.body?.username || req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const expectedRole = String(req.body?.role || '').trim();

  if (!rawIdentifier || !password) {
    return res.status(401).json({ success: false, message: 'Invalid username or password' });
  }

  let user = null;
  if (rawIdentifier.includes('@')) {
    user = await User.findOne({ email: rawIdentifier });
  } else {
    const username = normalizeUsername(rawIdentifier);
    if (!isValidUsername(username)) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }
    user = await User.findOne({ username });
  }

  // Never reveal whether the account exists before verifying credentials
  if (!user || !user.email) {
    return res.status(401).json({ success: false, message: 'Invalid username or password' });
  }

  let session = null;
  let passwordMatched = false;
  if (user.supabaseUserId) {
    session = await authenticateWithSupabasePassword(user.email, password);
  } else if (user.passwordHash) {
    passwordMatched = await bcrypt.compare(password, user.passwordHash);
  }

  if (!passwordMatched && !session) {
    return res.status(401).json({ success: false, message: 'Invalid username or password' });
  }

  if (user.isSuspended || user.accountStatus === 'suspended' || user.accountStatus === 'disabled') {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_DISABLED',
      message: user.suspensionReason || 'Your account has been suspended or disabled.',
    });
  }
  if (expectedRole && user.role !== expectedRole) {
    return res.status(403).json({
      success: false,
      code: 'ROLE_MISMATCH',
      message: 'This account does not belong to the selected login portal.',
    });
  }

  const token = session?.access_token ? null : signLocalUserToken(user);

  return res.json({
    success: true,
    message: rawIdentifier.includes('@') ? 'Authenticated via email' : 'Authenticated via username',
    data: {
      ...(session ? { session } : {}),
      ...(token ? { token } : {}),
      user: publicUser(user),
    },
  });
}

function getRegistrationProfile(role, body) {
  const canonicalRole = normalizeRole(role);
  const value = (key, fallback = '') => String(body?.[key] ?? fallback).trim();
  const village = value('village');
  const district = value('district');
  const state = value('state');
  const pinCode = value('pinCode');
  if (village.length < 2 || district.length < 2 || state.length < 2 || !PIN_CODE_REGEX.test(pinCode)) {
    return { error: 'Village, district, state, and a valid 6-digit PIN code are required.' };
  }

  if (canonicalRole === CANONICAL_ROLES.BUYER) {
    const shopName = value('shopName');
    const shopType = value('shopType');
    if (shopName.length < 2 || shopType.length < 2) {
      return { error: 'Shop name and shop type are required.' };
    }
    return {
      profile: { shopName: shopName.slice(0, 120), shopType: shopType.slice(0, 80), village, district, state, pinCode },
    };
  }

  if (canonicalRole === CANONICAL_ROLES.PRODUCER) {
    const companyName = value('companyName', body?.company);
    const supplierType = value('supplierType', body?.businessType);
    const businessAddress = value('businessAddress', body?.address);
    const businessDescription = value('businessDescription', body?.supplierDescription);
    if (companyName.length < 2 || supplierType.length < 2 || businessAddress.length < 5) {
      return { error: 'Company name, supplier type, and business address are required.' };
    }
    return {
      profile: {
        companyName: companyName.slice(0, 120),
        supplierType: supplierType.slice(0, 80),
        businessAddress: businessAddress.slice(0, 300),
        village,
        district,
        state,
        pinCode,
        businessDescription: businessDescription.slice(0, 1000),
      },
    };
  }

  const vehicleType = value('vehicleType');
  const vehicleNumber = value('vehicleNumber');
  const licenseNumber = value('licenseNumber');
  if (!vehicleType || !vehicleNumber || !licenseNumber) {
    return { error: 'Vehicle type, vehicle number, and driving license number are required.' };
  }
  return {
    profile: {
      vehicleType: vehicleType.slice(0, 80),
      vehicleNumber: vehicleNumber.slice(0, 30).toUpperCase(),
      licenseNumber: licenseNumber.slice(0, 40).toUpperCase(),
      village,
      district,
      state,
      pinCode,
    },
  };
}

function applyRoleProfileToUser(user, role, profile) {
  const canonicalRole = normalizeRole(role);
  user.businessProfile = undefined;
  user.supplierProfile = undefined;
  user.deliveryProfile = undefined;

  if (canonicalRole === CANONICAL_ROLES.BUYER) {
    user.businessProfile = profile;
    user.shopName = profile.shopName;
    user.shopType = profile.shopType;
  } else if (canonicalRole === CANONICAL_ROLES.PRODUCER) {
    user.supplierProfile = profile;
    user.company = profile.companyName;
    user.businessType = profile.supplierType;
    user.address = profile.businessAddress;
    user.supplierDescription = profile.businessDescription;
  } else {
    user.deliveryProfile = profile;
    user.vehicleType = profile.vehicleType;
    user.vehicleNumber = profile.vehicleNumber;
    user.licenseNumber = profile.licenseNumber;
  }
}

export async function registerRoleProfile(req, res) {
  const role = String(req.registrationRole || req.params.role || '').trim();
  if (!PUBLIC_REGISTRATION_ROLES.has(role)) {
    return res.status(404).json({ success: false, message: 'Registration role is not available.' });
  }
  if (req.body?.role && req.body.role !== role) {
    return res.status(400).json({ success: false, code: 'ROLE_MISMATCH', message: 'The registration role does not match this endpoint.' });
  }

  const claims = req.supabaseClaims;
  const email = String(claims.email || '').trim().toLowerCase();
  const submittedEmail = String(req.body?.email || '').trim().toLowerCase();
  const name = String(req.body?.name || '').trim();
  const phone = String(req.body?.phone || req.body?.mobile || '').trim();
  const username = normalizeUsername(req.body?.username);
  if (!email || name.length < 2 || name.length > 100 || !isValidIndianMobile(phone) || !isValidUsername(username)) {
    return res.status(400).json({
      success: false,
      message: 'A valid account email, username, full name, and Indian mobile number are required.',
    });
  }
  if (submittedEmail && submittedEmail !== email) {
    return res.status(403).json({ success: false, code: 'EMAIL_MISMATCH', message: 'Registration email must match the authenticated account.' });
  }
  const resultProfile = getRegistrationProfile(role, req.body || {});
  if (resultProfile.error) {
    return res.status(400).json({ success: false, message: resultProfile.error });
  }

  let result;
  try {
    result = await resolveOrCreateUserFromSupabase(claims, {
      body: { username, name, preferredLanguage: req.body?.preferredLanguage },
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ success: false, message: 'That email or username is already registered.' });
    }
    throw err;
  }
  if (result.errorStatus) {
    return res.status(result.errorStatus).json({
      success: false,
      ...(result.errorCode ? { code: result.errorCode } : {}),
      message: result.errorMessage,
    });
  }

  const user = result.user;
  if (user.role && user.role !== role) {
    return res.status(409).json({ success: false, code: 'ROLE_IMMUTABLE', message: 'This account is already registered with a different role.' });
  }
  if (user.role === role && isUserProfileComplete(user)) {
    return res.json({ success: true, message: 'Profile already registered.', data: { user: publicUser(user) } });
  }

  try {
    user.username = await ensureUniqueUsername(username, user._id);
  } catch (err) {
    return res.status(err.status || 400).json({ success: false, message: err.message });
  }
  user.name = name.slice(0, 100);
  user.phone = normalizeIndianMobile(phone);
  user.village = resultProfile.profile.village;
  user.district = resultProfile.profile.district;
  user.state = resultProfile.profile.state;
  user.pinCode = resultProfile.profile.pinCode;
  user.location = [user.village, user.district, user.state].join(', ');
  user.profileCompleted = true;
  user.isEmailVerified = Boolean(claims.emailVerified);
  user.role = role;
  user.accountStatus = role === 'shopkeeper' ? 'active' : 'pending';
  user.verificationStatus = role === 'shopkeeper' ? 'verified' : 'pending';
  user.address = String(req.body?.address || '').trim().slice(0, 300);
  applyRoleProfileToUser(user, role, resultProfile.profile);

  try {
    await user.save();
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ success: false, message: 'That email or username is already registered.' });
    }
    throw err;
  }
  if (user.username) await syncUsernameToSupabaseAdmin(user.supabaseUserId, user.username);
  await recordAudit({
    actor: user,
    action: 'ROLE_PROFILE_REGISTERED',
    targetType: 'user',
    targetId: user._id,
    details: { role, accountStatus: user.accountStatus },
  });

  return res.status(201).json({
    success: true,
    message: role === 'shopkeeper' ? 'Shopkeeper profile registered.' : 'Registration submitted for verification.',
    data: { user: publicUser(user) },
  });
}

export async function registerLocalAccount(req, res) {
  const role = String(req.body?.role || '').trim();
  if (!PUBLIC_REGISTRATION_ROLES.has(role)) {
    return res.status(400).json({ success: false, message: 'Registration role is not available.' });
  }

  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const name = String(req.body?.name || '').trim();
  const phone = String(req.body?.phone || req.body?.mobile || '').trim();
  const username = normalizeUsername(req.body?.username);
  const supabaseUserId = String(req.body?.supabaseUserId || '').trim() || undefined;
  const preferredLanguage = ALLOWED_LANGUAGES.has(req.body?.preferredLanguage)
    ? req.body.preferredLanguage
    : 'en';

  if (!email || !email.includes('@')) {
    return res.status(400).json({ success: false, message: 'A valid email address is required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
  }
  if (name.length < 2 || name.length > 100 || !isValidIndianMobile(phone) || !isValidUsername(username)) {
    return res.status(400).json({
      success: false,
      message: 'A valid username, full name, and 10-digit Indian mobile number are required.',
    });
  }

  const resultProfile = getRegistrationProfile(role, req.body || {});
  if (resultProfile.error) {
    return res.status(400).json({ success: false, message: resultProfile.error });
  }

  const existing = await User.findOne({ $or: [{ email }, { username }] });
  if (existing) {
    return res.status(409).json({
      success: false,
      message: existing.email === email
        ? 'An account with this email already exists.'
        : 'That username is already taken.',
    });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const canonicalRole = normalizeRole(role);
  const isBuyer = canonicalRole === CANONICAL_ROLES.BUYER;

  const user = new User({
    ...(supabaseUserId ? { supabaseUserId } : {}),
    email,
    username,
    name: name.slice(0, 100),
    phone: normalizeIndianMobile(phone),
    passwordHash,
    role,
    preferredLanguage,
    village: resultProfile.profile.village,
    district: resultProfile.profile.district,
    state: resultProfile.profile.state,
    pinCode: resultProfile.profile.pinCode,
    location: [resultProfile.profile.village, resultProfile.profile.district, resultProfile.profile.state].join(', '),
    address: String(req.body?.address || '').trim().slice(0, 300),
    profileCompleted: true,
    isEmailVerified: Boolean(req.body?.isEmailVerified),
    accountStatus: isBuyer ? 'active' : 'pending',
    verificationStatus: isBuyer ? 'verified' : 'pending',
  });

  applyRoleProfileToUser(user, role, resultProfile.profile);

  try {
    await user.save();
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ success: false, message: 'That email or username is already registered.' });
    }
    throw err;
  }

  await recordAudit({
    actor: user,
    action: 'LOCAL_ACCOUNT_REGISTERED',
    targetType: 'user',
    targetId: user._id,
    details: { role, accountStatus: user.accountStatus },
  });

  const token = signLocalUserToken(user);

  return res.status(201).json({
    success: true,
    message: isBuyer ? 'Account registered successfully.' : 'Registration submitted for verification.',
    data: {
      token,
      user: publicUser(user),
    },
  });
}

export async function syncProfile(req, res) {
  const requestedRole = req.body?.role ?? null;
  if (requestedRole) {
    const isPrivileged = ['admin', 'super_admin', 'moderator'].includes(requestedRole);
    return res.status(isPrivileged ? 403 : 400).json({
      success: false,
      message: isPrivileged
        ? 'Admin accounts cannot be registered publicly.'
        : 'Use the role-specific registration endpoint to submit a public profile.',
    });
  }
  const result = await resolveOrCreateUserFromSupabase(req.supabaseClaims, {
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

  if (['admin', 'super_admin', 'moderator', 'delivery'].includes(requestedRole)) {
    return res.status(403).json({
      success: false,
      code: 'INVALID_ROLE_SELECTION',
      message: 'Public onboarding only permits Buyer/Shopkeeper or Producer/Supplier role selection.',
    });
  }
  if (!PUBLIC_SELF_ROLES.has(requestedRole)) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_ROLE_SELECTION',
      message: 'Please select either Buyer/Shopkeeper or Producer/Supplier role.',
    });
  }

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

  const rawUsername = req.body?.username ?? claims.userMetadata?.username;
  if (rawUsername === undefined || String(rawUsername).trim() === '') {
    return res.status(400).json({ success: false, message: 'A unique username is required to complete registration.' });
  }
  try {
    user.username = await ensureUniqueUsername(rawUsername, user._id);
  } catch (err) {
    return res.status(err.status || 400).json({ success: false, message: err.message });
  }

  const preferredLanguage = req.body?.preferredLanguage;
  if (preferredLanguage && ALLOWED_LANGUAGES.has(preferredLanguage)) {
    user.preferredLanguage = preferredLanguage;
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

  if (normalizeRole(requestedRole) === CANONICAL_ROLES.BUYER) {
    const shopName = String(req.body?.shopName || '').trim();
    const shopType = String(req.body?.shopType || '').trim();
    if (shopName.length < 2) {
      return res.status(400).json({ success: false, message: 'Shop name is required.' });
    }
    if (shopType.length < 2) {
      return res.status(400).json({ success: false, message: 'Shop type is required.' });
    }

    user.role = requestedRole === 'buyer' ? 'buyer' : 'shopkeeper';
    user.shopName = shopName;
    user.shopType = shopType;
    user.businessProfile = {
      shopName,
      shopType,
      village,
      district,
      state,
      pinCode,
    };
    user.supplierProfile = undefined;
    user.deliveryProfile = undefined;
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

    user.role = requestedRole === 'producer' ? 'producer' : 'supplier';
    user.company = company;
    user.businessType = businessType;
    user.productCategories = [...new Set(productCategories)];
    user.verificationDocumentUrls = verificationDocumentUrls;
    user.supplierProfile = {
      companyName: company,
      supplierType: businessType,
      businessAddress: address,
      village,
      district,
      state,
      pinCode,
      businessDescription: String(req.body?.businessDescription || req.body?.supplierDescription || '').trim().slice(0, 1000),
    };
    user.businessProfile = undefined;
    user.deliveryProfile = undefined;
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

  try {
    await user.save();
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ success: false, message: 'That email or username is already registered.' });
    }
    throw err;
  }
  if (user.username) {
    await syncUsernameToSupabaseAdmin(user.supabaseUserId, user.username);
  }
  await recordAudit({
    actor: user,
    action: 'PROFILE_COMPLETED',
    targetType: 'user',
    targetId: user._id,
    details: { role: user.role, accountStatus: user.accountStatus },
  });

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
  assertValidUploadedBuffer(req.file);

  const kind = req.body?.kind === 'verification_doc' ? 'verification_doc' : 'profile_photo';
  if (kind === 'profile_photo' && !req.file.mimetype.startsWith('image/')) {
    return res.status(400).json({ success: false, message: 'Profile photo must be an image file (JPEG, PNG, WebP, GIF).' });
  }
  const folder = kind === 'verification_doc' ? 'verification-docs' : 'profiles';
  const stored = await storageService.saveUploadedFile(req.file, folder);

  // Attach verification docs immediately if user record exists so download ACL works before form submit
  if (kind === 'verification_doc' && req.supabaseClaims?.sub) {
    await User.updateOne(
      { supabaseUserId: req.supabaseClaims.sub },
      { $addToSet: { verificationDocumentUrls: stored.url } },
    ).catch(() => {});
  }

  return res.status(201).json({
    success: true,
    message: 'File uploaded successfully',
    data: stored,
  });
}

export async function getProtectedVerificationDoc(req, res) {
  const safeName = path.basename(req.params.filename || '');
  if (!safeName || safeName !== req.params.filename) {
    return res.status(400).json({ success: false, message: 'Invalid filename' });
  }

  const docUrl = `/uploads/verification-docs/${safeName}`;
  const isOwner = (req.user.verificationDocumentUrls || []).includes(docUrl);
  const canonicalRole = normalizeRole(req.user.role);
  if (!['admin', 'super_admin'].includes(canonicalRole) && !isOwner) {
    return res.status(403).json({ success: false, message: 'You do not have permission to view this document' });
  }

  const fullPath = path.join(getUploadRoot(), 'verification-docs', safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ success: false, message: 'Document not found' });
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(fullPath);
}

export async function getDemoAccounts(req, res) {
  if (!isDemoModeEnabled()) {
    return res.json({ success: true, message: 'Supabase demo mode disabled', data: { enabled: false, accounts: [] } });
  }
  const demoUsers = await User.find({ isDemo: true, supabaseUserId: { $exists: true, $ne: null } })
    .select('role name email username')
    .lean();
  const byRole = new Map(demoUsers.map((entry) => [entry.role, entry]));
  const accounts = DEMO_ACCOUNT_META
    .filter((item) => byRole.has(item.role))
    .map((item) => ({
      ...item,
      name: byRole.get(item.role).name,
      email: byRole.get(item.role).email,
      username: byRole.get(item.role).username,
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

  let usernameChanged = false;
  if (req.body.username !== undefined && String(req.body.username).trim() !== '') {
    const nextUsername = await ensureUniqueUsername(req.body.username, req.user._id);
    if (nextUsername !== req.user.username) {
      req.user.username = nextUsername;
      usernameChanged = true;
    }
  }

  if (req.body.preferredLanguage !== undefined) {
    if (!ALLOWED_LANGUAGES.has(req.body.preferredLanguage)) {
      return res.status(400).json({ success: false, message: 'Unsupported language. Supported: en, te, hi.' });
    }
    req.user.preferredLanguage = req.body.preferredLanguage;
  }

  if (req.body.pinCode !== undefined && String(req.body.pinCode).trim() !== '') {
    const pin = String(req.body.pinCode).trim();
    if (!PIN_CODE_REGEX.test(pin)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 6-digit PIN code.' });
    }
    req.user.pinCode = pin;
  }

  if (req.body.gstNumber !== undefined && String(req.body.gstNumber).trim() !== '') {
    const gst = String(req.body.gstNumber).trim().toUpperCase();
    if (!GST_REGEX.test(gst)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 15-character GSTIN.' });
    }
    req.user.gstNumber = gst;
  } else if (req.body.gstNumber === '') {
    req.user.gstNumber = '';
  }

  const incomingPhone = req.body.phone !== undefined ? req.body.phone : req.body.mobile;
  if (incomingPhone !== undefined && String(incomingPhone).trim() !== '') {
    if (!isValidIndianMobile(incomingPhone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit Indian mobile number.' });
    }
    req.user.phone = normalizeIndianMobile(incomingPhone);
  }

  const allowed = [
    'name',
    'address',
    'village',
    'district',
    'state',
    'shopName',
    'shopType',
    'company',
    'businessType',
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
  if (req.body.notificationPreferences && typeof req.body.notificationPreferences === 'object') {
    req.user.notificationPreferences = {
      ...(req.user.notificationPreferences?.toObject?.() || req.user.notificationPreferences || {}),
      ...req.body.notificationPreferences,
    };
  }
  await req.user.save();

  if (usernameChanged) {
    await syncUsernameToSupabaseAdmin(req.user.supabaseUserId, req.user.username);
    await recordAudit({
      actor: req.user,
      action: 'USERNAME_UPDATED',
      targetType: 'user',
      targetId: req.user._id,
      details: { username: req.user.username },
    });
  }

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
