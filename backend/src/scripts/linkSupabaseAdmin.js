import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import User from '../models/User.js';

/**
 * Safely creates or links an Administrator MongoDB profile to an existing
 * Supabase Auth user using server-only ADMIN_EMAIL / ADMIN_SUPABASE_UID.
 */
async function linkAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const name = (process.env.ADMIN_NAME || 'SajhaSupply Admin').trim();
  const supabaseUserId = process.env.ADMIN_SUPABASE_UID?.trim();

  if (!email || !supabaseUserId) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_SUPABASE_UID in backend/.env before running link-admin.');
  }

  await connectDatabase();
  try {
    const existing = await User.findOne({ email });
    if (existing) {
      if (existing.role !== 'admin') {
        throw new Error('Refusing to promote a non-admin account automatically.');
      }
      existing.supabaseUserId = supabaseUserId;
      existing.authProvider = 'supabase';
      existing.isEmailVerified = true;
      existing.accountStatus = 'active';
      await existing.save();
      console.log(`Linked existing admin ${email} to Supabase UID ${supabaseUserId}.`);
      return;
    }

    await User.create({
      supabaseUserId,
      authProvider: 'supabase',
      name,
      email,
      role: 'admin',
      accountStatus: 'active',
      isEmailVerified: true,
      verificationStatus: 'verified',
    });
    console.log(`Provisioned admin ${email} linked to Supabase UID ${supabaseUserId}.`);
  } finally {
    await mongoose.disconnect();
  }
}

linkAdmin().catch((err) => {
  console.error(`Admin link failed: ${err.message}`);
  process.exitCode = 1;
});
