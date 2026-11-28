import { createRemoteJWKSet, jwtVerify } from 'jose';

let cachedJwksUrl = '';
let cachedJwks = null;
let customTestVerifier = null;

export function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || 'https://dwpgjcivgetyhumnsvjk.supabase.co').replace(/\/$/, '');
  const issuer = (process.env.SUPABASE_ISSUER || `${url}/auth/v1`).replace(/\/$/, '');
  const jwksUrl = process.env.SUPABASE_JWKS_URL || `${issuer}/.well-known/jwks.json`;
  const audience = process.env.SUPABASE_JWT_AUDIENCE || 'authenticated';
  return { url, issuer, jwksUrl, audience };
}

function getRemoteJwks(jwksUrl) {
  if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
    cachedJwksUrl = jwksUrl;
    cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
  }
  return cachedJwks;
}

export function setTokenVerifierForTest(verifierFn) {
  customTestVerifier = verifierFn;
}

export async function verifySupabaseToken(token) {
  if (customTestVerifier) {
    return customTestVerifier(token);
  }

  const { issuer, jwksUrl, audience } = getSupabaseConfig();
  let payload;

  try {
    const jwks = getRemoteJwks(jwksUrl);
    ({ payload } = await jwtVerify(token, jwks, {
      issuer,
      audience,
    }));
  } catch (jwksError) {
    const legacySecret = process.env.SUPABASE_JWT_SECRET;
    if (!legacySecret) throw jwksError;
    const secretKey = new TextEncoder().encode(legacySecret);
    ({ payload } = await jwtVerify(token, secretKey, {
      issuer,
      audience,
    }));
  }

  if (!payload?.sub) {
    throw new Error('Supabase token missing subject');
  }

  return normalizeClaims(payload);
}

export function normalizeClaims(payload) {
  const email = (payload.email || payload.user_metadata?.email || '').toLowerCase().trim();
  const emailVerified = Boolean(
    payload.email_verified ??
    payload.user_metadata?.email_verified ??
    payload.app_metadata?.email_verified ??
    false,
  );
  return {
    sub: payload.sub,
    email,
    emailVerified,
    phone: payload.phone || '',
    userMetadata: payload.user_metadata || {},
    appMetadata: payload.app_metadata || {},
    jti: payload.jti || null,
    iat: payload.iat || null,
    exp: payload.exp || null,
  };
}
