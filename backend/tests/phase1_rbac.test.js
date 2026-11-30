import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import AuditLog from '../src/models/AuditLog.js';
import {
  ALL_CANONICAL_ROLES,
  CANONICAL_ROLES,
  PERMISSIONS,
  getPermissionsForRole,
  hasPermission,
  normalizeRole,
} from '../src/config/permissions.js';
import { requireAuth } from '../src/middleware/auth.js';
import { requireOwnership } from '../src/middleware/roles.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Phase 1: RBAC Foundation (6 Canonical Roles, Legacy Normalization, Permissions & Audit)', () => {
  before(async () => {
    await startTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    process.env.NODE_ENV = 'test';
  });

  after(async () => {
    await stopTestDb();
  });

  it('normalizes legacy roles and exposes central permissions for all six canonical roles', () => {
    assert.deepEqual(
      ALL_CANONICAL_ROLES,
      ['super_admin', 'admin', 'moderator', 'delivery', 'producer', 'buyer'],
    );
    assert.equal(normalizeRole('supplier'), CANONICAL_ROLES.PRODUCER);
    assert.equal(normalizeRole('shopkeeper'), CANONICAL_ROLES.BUYER);
    assert.equal(normalizeRole('producer'), CANONICAL_ROLES.PRODUCER);
    assert.equal(normalizeRole('buyer'), CANONICAL_ROLES.BUYER);
    assert.equal(normalizeRole('moderator'), CANONICAL_ROLES.MODERATOR);
    assert.equal(normalizeRole('super_admin'), CANONICAL_ROLES.SUPER_ADMIN);
    assert.equal(normalizeRole('unknown_role'), null);

    assert.equal(hasPermission('supplier', PERMISSIONS.PRODUCT_CREATE_OWN), true);
    assert.equal(hasPermission('shopkeeper', PERMISSIONS.ENQUIRY_CREATE), true);
    assert.equal(hasPermission('moderator', PERMISSIONS.PRODUCT_MODERATE), true);
    assert.equal(hasPermission('moderator', PERMISSIONS.ADMIN_MANAGE), false);
    assert.equal(hasPermission('admin', PERMISSIONS.ADMIN_MANAGE), false);
    assert.equal(hasPermission('super_admin', PERMISSIONS.ADMIN_MANAGE), true);
    assert.ok(getPermissionsForRole('supplier').includes(PERMISSIONS.PRODUCT_UPDATE_OWN));
  });

  it('loads canonicalRole and permissions on /api/auth/me and /api/auth/permissions for legacy & Google-synced users', async () => {
    const legacySupplier = await User.create({
      supabaseUserId: 'supa-legacy-supplier',
      name: 'Ramesh Farmer',
      email: 'ramesh@example.com',
      role: 'supplier',
      profileCompleted: true,
      accountStatus: 'active',
      verificationStatus: 'verified',
      isEmailVerified: true,
    });

    const token = await signSupabaseTestJwt({
      sub: legacySupplier.supabaseUserId,
      email: legacySupplier.email,
      emailVerified: true,
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.role, 'supplier');
    assert.equal(meRes.body.data.canonicalRole, 'producer');
    assert.ok(meRes.body.data.permissions.includes(PERMISSIONS.PRODUCT_CREATE_OWN));

    const permRes = await request(app)
      .get('/api/auth/permissions')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(permRes.status, 200);
    assert.equal(permRes.body.data.canonicalRole, 'producer');
    assert.ok(permRes.body.data.permissions.includes(PERMISSIONS.ENQUIRY_RESPOND_OWN));
  });

  it('enforces moderator, admin, and super_admin boundaries and records audit logs for role changes', async () => {
    const [superAdmin, admin, moderator, buyer] = await User.create([
      {
        supabaseUserId: 'supa-super-admin',
        name: 'Super Admin',
        email: 'super@sajhasupply.in',
        role: 'super_admin',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'supa-admin',
        name: 'Platform Admin',
        email: 'admin@sajhasupply.in',
        role: 'admin',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'supa-moderator',
        name: 'Case Moderator',
        email: 'mod@sajhasupply.in',
        role: 'moderator',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'supa-buyer',
        name: 'Buyer User',
        email: 'buyer@sajhasupply.in',
        role: 'shopkeeper',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
    ]);

    const superToken = await signSupabaseTestJwt({ sub: superAdmin.supabaseUserId, email: superAdmin.email, emailVerified: true });
    const adminToken = await signSupabaseTestJwt({ sub: admin.supabaseUserId, email: admin.email, emailVerified: true });
    const modToken = await signSupabaseTestJwt({ sub: moderator.supabaseUserId, email: moderator.email, emailVerified: true });

    // Moderator can view products for moderation & disputes, but cannot list/manage users or audit logs
    const modProducts = await request(app).get('/api/admin/products').set('Authorization', `Bearer ${modToken}`);
    assert.equal(modProducts.status, 200);

    const modUsers = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${modToken}`);
    assert.equal(modUsers.status, 403);
    assert.equal(modUsers.body.code, 'FORBIDDEN_PERMISSION');

    const modAudit = await request(app).get('/api/admin/audit-logs').set('Authorization', `Bearer ${modToken}`);
    assert.equal(modAudit.status, 403);

    // Admin cannot promote/change roles (Super Admin only)
    const adminPromote = await request(app)
      .patch(`/api/admin/users/${buyer._id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'moderator' });
    assert.equal(adminPromote.status, 403);
    assert.equal(adminPromote.body.code, 'FORBIDDEN_PERMISSION');

    // Super Admin can update role and action is recorded in AuditLog
    const superPromote = await request(app)
      .patch(`/api/admin/users/${buyer._id}/role`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ role: 'moderator' });
    assert.equal(superPromote.status, 200);
    assert.equal(superPromote.body.data.role, 'moderator');
    assert.equal(superPromote.body.data.canonicalRole, 'moderator');

    const auditEntry = await AuditLog.findOne({ action: 'USER_ROLE_UPDATED', targetId: buyer._id.toString() }).lean();
    assert.ok(auditEntry);
    assert.equal(auditEntry.actorCanonicalRole, 'super_admin');
    assert.equal(auditEntry.details.previousRole, 'shopkeeper');
    assert.equal(auditEntry.details.newRole, 'moderator');
  });

  it('enforces resource ownership via requireOwnership while allowing admin/super_admin bypass', async () => {
    const [owner, other, admin] = await User.create([
      {
        supabaseUserId: 'supa-owner',
        name: 'Owner Producer',
        email: 'owner@sajhasupply.in',
        role: 'producer',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'supa-other',
        name: 'Other Producer',
        email: 'other@sajhasupply.in',
        role: 'supplier',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'supa-own-admin',
        name: 'Admin Bypass',
        email: 'ownadmin@sajhasupply.in',
        role: 'admin',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
    ]);

    const testApp = express();
    testApp.get(
      '/owned/:ownerId',
      requireAuth,
      requireOwnership((req) => req.params.ownerId),
      (req, res) => res.json({ ok: true, actor: req.canonicalRole }),
    );

    const ownerToken = await signSupabaseTestJwt({ sub: owner.supabaseUserId, email: owner.email, emailVerified: true });
    const otherToken = await signSupabaseTestJwt({ sub: other.supabaseUserId, email: other.email, emailVerified: true });
    const adminToken = await signSupabaseTestJwt({ sub: admin.supabaseUserId, email: admin.email, emailVerified: true });

    const ownerRes = await request(testApp).get(`/owned/${owner._id}`).set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(ownerRes.status, 200);

    const otherRes = await request(testApp).get(`/owned/${owner._id}`).set('Authorization', `Bearer ${otherToken}`);
    assert.equal(otherRes.status, 403);
    assert.equal(otherRes.body.code, 'FORBIDDEN_OWNERSHIP');

    const adminRes = await request(testApp).get(`/owned/${owner._id}`).set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminRes.status, 200);
  });
});

