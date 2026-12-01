import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import RevokedToken from '../models/RevokedToken.js';
import { verifySupabaseToken } from '../services/supabaseJwt.js';
import { isDemoModeEnabled } from '../utils/demoConfig.js';
import { isPartnerVerified, isUserProfileComplete } from '../utils/userStatus.js';
import { CANONICAL_ROLES, getEffectivePermissions, normalizeRole } from '../config/permissions.js';

const LOCAL_JWT_ISSUER = 'sajhasupply-local';

function getLocalJwtSecret() {
  return process.env.JWT_SECRET || process.env.SUPABASE_JWT_SECRET || 'sajhasupply-local-dev-secret';
}

export function signLocalUserToken(user) {
  const payload = {
    sub: String(user._id),
    localUserId: String(user._id),
    email: user.email || null,
    role: user.role || 'buyer',
    tokenVersion: user.tokenVersion ?? 0,
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, getLocalJwtSecret(), {
    algorithm: 'HS256',
    issuer: LOCAL_JWT_ISSUER,
    expiresIn: '7d',
  });
}

export function verifyLocalUserToken(token) {
  const decoded = jwt.verify(token, getLocalJwtSecret(), {
    algorithms: ['HS256'],
    issuer: LOCAL_JWT_ISSUER,
  });
  if (!decoded || typeof decoded !== 'object' || !decoded.localUserId) {
    throw new Error('Invalid local token payload');
  }
  return {
    sub: String(decoded.localUserId),
    localUserId: String(decoded.localUserId),
    email: decoded.email || null,
    role: decoded.role || 'buyer',
    tokenVersion: typeof decoded.tokenVersion === 'number' ? decoded.tokenVersion : null,
    jti: decoded.jti || null,
    exp: decoded.exp || null,
    isLocalToken: true,
  };
}

export async function verifyAnyAuthToken(token) {
  try {
    return await verifySupabaseToken(token);
  } catch {
    return verifyLocalUserToken(token);
  }
}

export async function requireSupabaseToken(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  let claims;
  try {
    claims = await verifySupabaseToken(token);
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired Supabase token' });
  }

  try {
    if (claims.jti) {
      const revoked = await RevokedToken.exists({ jti: claims.jti });
      if (revoked) {
        return res.status(401).json({ success: false, message: 'Session has been logged out' });
      }
    }
    req.supabaseClaims = claims;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function resolveMongoUserFromClaims(claims) {
  let user = null;
  if (claims?.isLocalToken && claims?.localUserId) {
    user = await User.findById(claims.localUserId);
  } else if (claims?.sub) {
    user = await User.findOne({ supabaseUserId: claims.sub });
  }
  if (!user) {
    return {
      error: 'SajhaSupply profile not found for this Supabase account. Complete profile sync first.',
      code: 'PROFILE_NOT_SYNCED',
      status: 403,
    };
  }
  if (user.isSuspended || user.accountStatus === 'suspended' || user.accountStatus === 'disabled') {
    return {
      error: user.suspensionReason || 'Your account has been suspended or disabled.',
      code: 'ACCOUNT_DISABLED',
      status: 403,
    };
  }
  if (
    claims?.isLocalToken &&
    typeof claims.tokenVersion === 'number' &&
    claims.tokenVersion !== (user.tokenVersion ?? 0)
  ) {
    return {
      error: 'Session has been revoked. Please sign in again.',
      code: 'SESSION_REVOKED',
      status: 401,
    };
  }
  if (user.isDemo && !isDemoModeEnabled()) {
    return {
      error: 'Demo accounts are disabled in this environment.',
      code: 'DEMO_DISABLED',
      status: 403,
    };
  }
  if (claims.emailVerified && !user.isEmailVerified) {
    user.isEmailVerified = true;
    await user.save();
  }
  return { user };
}

export async function requireAuth(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  let claims;
  try {
    claims = await verifyAnyAuthToken(token);
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }

  try {
    if (claims.jti) {
      const revoked = await RevokedToken.exists({ jti: claims.jti });
      if (revoked) {
        return res.status(401).json({ success: false, message: 'Session has been logged out' });
      }
    }
    req.supabaseClaims = claims;

    const resolved = await resolveMongoUserFromClaims(claims);
    if (resolved.error) {
      return res.status(resolved.status).json({
        success: false,
        code: resolved.code,
        message: resolved.error,
      });
    }

    req.user = resolved.user;
    req.canonicalRole = normalizeRole(resolved.user.role);
    req.permissions = getEffectivePermissions(resolved.user);
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuth(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return next();
  try {
    const claims = await verifyAnyAuthToken(token);
    if (claims.jti) {
      const revoked = await RevokedToken.exists({ jti: claims.jti });
      if (revoked) return next();
    }
    const resolved = await resolveMongoUserFromClaims(claims);
    if (!resolved.error) {
      req.supabaseClaims = claims;
      req.user = resolved.user;
      req.canonicalRole = normalizeRole(resolved.user.role);
      req.permissions = getEffectivePermissions(resolved.user);
    }
  } catch {
    // Ignore invalid optional tokens on public routes
  }
  return next();
}

export function requireVerifiedEmail(req, res, next) {
  if (!req.user?.isEmailVerified) {
    return res.status(403).json({
      success: false,
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Please verify your email address before performing this action.',
    });
  }
  return next();
}

export function requireCompletedProfile(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
  if (!isUserProfileComplete(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'PROFILE_INCOMPLETE',
      message: 'Please complete your profile and role selection before continuing.',
    });
  }
  return next();
}

export function requireVerifiedAccount(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
  if (!isUserProfileComplete(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'PROFILE_INCOMPLETE',
      message: 'Please complete your profile and role selection before continuing.',
    });
  }
  const canonicalRole = normalizeRole(req.user.role);
  if ((canonicalRole === CANONICAL_ROLES.PRODUCER || canonicalRole === CANONICAL_ROLES.DELIVERY) && !isPartnerVerified(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_NOT_VERIFIED',
      message: 'Your partner account is awaiting admin verification.',
    });
  }
  return next();
}
