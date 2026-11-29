import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import User from '../models/User.js';

async function createAdmin() {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !username || !password) {
    throw new Error('Set ADMIN_NAME, ADMIN_EMAIL, ADMIN_USERNAME, and ADMIN_PASSWORD in backend/.env.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must contain at least 8 characters.');
  }
  if (!/^[a-z0-9][a-z0-9_]{2,23}$/.test(username)) {
    throw new Error('ADMIN_USERNAME must be 3-24 lowercase letters, numbers, or underscores.');
  }

  try {
    await connectDatabase();
    const existing = await User.findOne({ email });

    if (existing) {
      if (existing.role !== 'admin') {
        throw new Error('That email belongs to a non-admin account; no role was changed.');
      }
      if (existing.username && existing.username !== username) {
        throw new Error('That admin account already has a different username.');
      }
      const usernameTaken = await User.exists({ username, _id: { $ne: existing._id } });
      if (usernameTaken) throw new Error('ADMIN_USERNAME is already in use.');
      existing.username = username;
      await existing.save();
      console.log('Admin account already exists.');
      return;
    }

    if (await User.exists({ username })) {
      throw new Error('ADMIN_USERNAME is already in use.');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({
      name,
      email,
      username,
      passwordHash,
      role: 'admin',
      profileCompleted: true,
      accountStatus: 'active',
      verificationStatus: 'verified',
    });
    console.log('Admin account created.');
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin().catch((error) => {
  console.error(`Admin setup failed: ${error.message}`);
  process.exitCode = 1;
});
