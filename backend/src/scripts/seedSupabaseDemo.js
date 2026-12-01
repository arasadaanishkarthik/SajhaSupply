import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import User from '../models/User.js';
import { DEMO_USERS_SEED, seedDemoData } from './seedDemo.js';
import { isDemoModeEnabled } from '../utils/demoConfig.js';

/**
 * Provisions corresponding Supabase Auth demo users via Supabase Admin API
 * and links their real Supabase `id` into MongoDB `User.supabaseUserId`.
 * Requires server-only SUPABASE_URL and SUPABASE_SECRET_KEY in backend/.env.
 */
async function ensureSupabaseDemoUsers() {
  if (!isDemoModeEnabled()) {
    throw new Error('Demo seeding is disabled. Set ENABLE_DEMO_ACCOUNTS=true in non-production.');
  }
  const supabaseUrl = (process.env.SUPABASE_URL || 'https://dwpgjcivgetyhumnsvjk.supabase.co').replace(/\/$/, '');
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('SUPABASE_SECRET_KEY is required in backend/.env to provision Supabase Auth demo users.');
  }

  await connectDatabase();
  try {
    await seedDemoData();

    const listRes = await fetch(`${supabaseUrl}/auth/v1/admin/users?per_page=100`, {
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
      },
    });
    if (!listRes.ok) {
      throw new Error(`Failed to list Supabase users (${listRes.status})`);
    }
    const listJson = await listRes.json();
    const existingByEmail = new Map((listJson.users || []).map((u) => [u.email?.toLowerCase(), u]));

    for (const spec of DEMO_USERS_SEED) {
      const password = process.env[spec.passwordEnv] || spec.fallbackPassword;
      let supabaseUser = existingByEmail.get(spec.email);

      if (!supabaseUser) {
        const createRes = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: secretKey,
            Authorization: `Bearer ${secretKey}`,
          },
          body: JSON.stringify({
            email: spec.email,
            password,
            email_confirm: true,
            user_metadata: { full_name: spec.name, demo_role: spec.role, username: spec.username },
          }),
        });
        if (!createRes.ok) {
          const msg = await createRes.text();
          throw new Error(`Failed to create Supabase user ${spec.email}: ${msg}`);
        }
        supabaseUser = await createRes.json();
      }

      const updateRes = await fetch(
        `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(supabaseUser.id)}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            apikey: secretKey,
            Authorization: `Bearer ${secretKey}`,
          },
          body: JSON.stringify({
            password,
            email_confirm: true,
            user_metadata: { full_name: spec.name, demo_role: spec.role, username: spec.username },
          }),
        },
      );
      if (!updateRes.ok) {
        const msg = await updateRes.text();
        throw new Error(`Failed to update Supabase demo user ${spec.email}: ${msg}`);
      }

      await User.updateOne(
        { email: spec.email, isDemo: true },
        {
          $set: {
            supabaseUserId: supabaseUser.id,
            authProvider: 'supabase',
            username: spec.username,
            isEmailVerified: true,
          },
        },
      );
      console.log(`Linked Supabase demo user ${spec.email} -> ${supabaseUser.id}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

ensureSupabaseDemoUsers().catch((err) => {
  console.error(`Supabase demo seed failed: ${err.message}`);
  process.exitCode = 1;
});
