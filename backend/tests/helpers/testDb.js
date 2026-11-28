import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { generateKeyPair, jwtVerify, SignJWT } from 'jose';
import { getSupabaseConfig, normalizeClaims, setTokenVerifierForTest } from '../../src/services/supabaseJwt.js';

let mongoServer;
let keyPair;

export async function startTestDb() {
  process.env.NODE_ENV = 'test';
  process.env.SUPABASE_URL = 'https://dwpgjcivgetyhumnsvjk.supabase.co';
  process.env.ENABLE_DEMO_ACCOUNTS = 'true';

  keyPair = await generateKeyPair('RS256');
  const { issuer, audience } = getSupabaseConfig();

  setTokenVerifierForTest(async (token) => {
    const { payload } = await jwtVerify(token, keyPair.publicKey, {
      issuer,
      audience,
    });
    if (!payload?.sub) throw new Error('Missing sub');
    return normalizeClaims(payload);
  });

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
}

export async function signSupabaseTestJwt({
  sub,
  email,
  emailVerified = true,
  userMetadata = {},
  issuer,
  audience,
  expiresIn = '1h',
  jti,
}) {
  const cfg = getSupabaseConfig();
  const jwtBuilder = new SignJWT({
    email,
    email_verified: emailVerified,
    user_metadata: userMetadata,
    ...(jti ? { jti } : {}),
  })
    .setProtectedHeader({ alg: 'RS256' })
    .setSubject(sub)
    .setIssuer(issuer || cfg.issuer)
    .setAudience(audience || cfg.audience)
    .setIssuedAt();

  if (expiresIn === 'expired') {
    jwtBuilder.setExpirationTime(Math.floor(Date.now() / 1000) - 60);
  } else {
    jwtBuilder.setExpirationTime(expiresIn);
  }

  return jwtBuilder.sign(keyPair.privateKey);
}

export async function clearTestDb() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function stopTestDb() {
  setTokenVerifierForTest(null);
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}
