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
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  const supabaseUserId = process.env.ADMIN_SUPABASE_UID?.trim();

  if (!email || !username || !supabaseUserId) {
    throw new Error('Set ADMIN_EMAIL, ADMIN_USERNAME, and ADMIN_SUPABASE_UID in backend/.env before running link-admin.');
  }
  if (!/^[a-z0-9][a-z0-9_]{2,23}$/.test(username)) {
    throw new Error('ADMIN_USERNAME must be 3-24 lowercase letters, numbers, or underscores.');
  }

  await connectDatabase();
  try {
    const existing = await User.findOne({ email });
    if (existing) {
      if (existing.role !== 'admin') {
        throw new Error('Refusing to promote a non-admin account automatically.');
      }
      if (existing.username && existing.username !== username) {
        throw new Error('That admin account already has a different username.');
      }
      const usernameTaken = await User.exists({ username, _id: { $ne: existing._id } });
      if (usernameTaken) throw new Error('ADMIN_USERNAME is already in use.');
      existing.supabaseUserId = supabaseUserId;
      existing.authProvider = 'supabase';
      existing.username = username;
      existing.profileCompleted = true;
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
      username,
      role: 'admin',
      profileCompleted: true,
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
