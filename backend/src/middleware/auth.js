import User from '../models/User.js';
import RevokedToken from '../models/RevokedToken.js';
import { verifySupabaseToken } from '../services/supabaseJwt.js';
import { isDemoModeEnabled } from '../utils/demoConfig.js';
import { isPartnerVerified, isUserProfileComplete } from '../utils/userStatus.js';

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
  const user = await User.findOne({ supabaseUserId: claims.sub });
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
    claims = await verifySupabaseToken(token);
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
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuth(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return next();
  try {
    const claims = await verifySupabaseToken(token);
    if (claims.jti) {
      const revoked = await RevokedToken.exists({ jti: claims.jti });
      if (revoked) return next();
    }
    const resolved = await resolveMongoUserFromClaims(claims);
    if (!resolved.error) {
      req.supabaseClaims = claims;
      req.user = resolved.user;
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
  if ((req.user.role === 'supplier' || req.user.role === 'delivery') && !isPartnerVerified(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_NOT_VERIFIED',
      message: 'Your partner account is awaiting admin verification.',
    });
  }
  return next();
}
