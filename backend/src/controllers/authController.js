import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { createHash, randomBytes } from 'node:crypto';
import { isEmailConfigured, sendEmail } from '../services/emailService.js';

const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, phone: user.phone, village: user.village, role: user.role, createdAt: user.createdAt });
const tokenFor = (user) => jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

export async function register(req, res) {
  const { name, email, password, phone = '', village = '', role = 'shopkeeper' } = req.body;
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash, phone, village, role });
  res.status(201).json({ success: true, message: 'Account registered successfully', data: { user: publicUser(user), token: tokenFor(user) } });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ success: false, message: 'Invalid email or password' });
  }
  res.json({ success: true, message: 'Login successful', data: { user: publicUser(user), token: tokenFor(user) } });
}

export function me(req, res) {
  res.json({ success: true, message: 'Current user fetched successfully', data: publicUser(req.user) });
}

export async function forgotPassword(req, res) {
  if (!isEmailConfigured('account')) {
    return res.status(503).json({ success: false, message: 'Password recovery email is not configured on the server.' });
  }
  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const token = randomBytes(32).toString('hex');
    user.passwordResetTokenHash = createHash('sha256').update(token).digest('hex');
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    const frontend = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    try {
      await sendEmail('account', {
        to_name: user.name,
        to_email: user.email,
        subject: 'Reset your SajhaSupply password',
        heading: 'Password reset requested',
        message: 'Use the secure link below to choose a new password. This link expires in 30 minutes. If you did not request this, you can ignore this email.',
        action_text: 'Reset password',
        action_url: `${frontend}/#/reset-password?token=${token}`,
        details: 'This password reset link can only be used once.',
        footer_text: 'SajhaSupply account security',
      });
    } catch (error) {
      user.passwordResetTokenHash = undefined;
      user.passwordResetExpiresAt = undefined;
      await user.save();
      console.error('Password reset email delivery failed:', error.message);
    }
  }
  res.status(202).json({ success: true, message: 'If the account exists, password recovery instructions have been sent.' });
}

export async function resetPassword(req, res) {
  const tokenHash = createHash('sha256').update(req.body.token).digest('hex');
  const user = await User.findOne({ passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { $gt: new Date() } }).select('+passwordResetTokenHash +passwordResetExpiresAt');
  if (!user) return res.status(400).json({ success: false, message: 'This password reset link is invalid or expired.' });
  user.passwordHash = await bcrypt.hash(req.body.password, 12);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();
  res.json({ success: true, message: 'Password updated successfully.' });
}
