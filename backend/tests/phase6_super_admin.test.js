import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import AuditLog from '../src/models/AuditLog.js';
import { PERMISSIONS } from '../src/config/permissions.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Phase 6: Super Admin & Platform Controls (Admin Lifecycle, Permissions, Analytics, Security & Audit)', () => {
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

  it('restricts /api/super-admin/* to super_admin, manages admin accounts/permissions, and records audit logs', async () => {
    const [superAdmin, regularAdmin] = await User.create([
      {
        supabaseUserId: 'p6-super',
        name: 'Root Super Admin',
        email: 'root@sajhasupply.in',
        role: 'super_admin',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p6-admin',
        name: 'Ops Admin',
        email: 'ops@sajhasupply.in',
        role: 'admin',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
    ]);

    const superToken = await signSupabaseTestJwt({ sub: superAdmin.supabaseUserId, email: superAdmin.email, emailVerified: true });
    const adminToken = await signSupabaseTestJwt({ sub: regularAdmin.supabaseUserId, email: regularAdmin.email, emailVerified: true });

    // Regular admin cannot access Super Admin controls
    const blockedRes = await request(app)
      .get('/api/super-admin/admins')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(blockedRes.status, 403);
    assert.equal(blockedRes.body.code, 'FORBIDDEN_PERMISSION');

    // Super Admin creates a new moderator account
    const createRes = await request(app)
      .post('/api/super-admin/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        name: 'Regional Moderator',
        email: 'regmod@sajhasupply.in',
        role: 'moderator',
        phone: '9876543210',
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.role, 'moderator');
    const createdModId = createRes.body.data.id;

    // Super Admin grants USERS_VERIFY to moderator, and revokes AUDIT_VIEW from regularAdmin
    const grantRes = await request(app)
      .patch(`/api/super-admin/admins/${createdModId}/permissions`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ grant: [PERMISSIONS.USERS_VERIFY] });
    assert.equal(grantRes.status, 200);
    assert.ok(grantRes.body.data.permissions.includes(PERMISSIONS.USERS_VERIFY));

    const revokeRes = await request(app)
      .patch(`/api/super-admin/admins/${regularAdmin._id}/permissions`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ revoke: [PERMISSIONS.AUDIT_VIEW] });
    assert.equal(revokeRes.status, 200);
    assert.equal(revokeRes.body.data.permissions.includes(PERMISSIONS.AUDIT_VIEW), false);

    // Revoked permission is enforced immediately
    const adminAuditRes = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminAuditRes.status, 403);

    // Super Admin suspends and reactivates the created moderator
    const suspendRes = await request(app)
      .patch(`/api/super-admin/admins/${createdModId}/status`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ accountStatus: 'suspended', reason: 'Shift ended' });
    assert.equal(suspendRes.status, 200);
    assert.equal(suspendRes.body.data.isSuspended, true);

    // Global analytics, security overview, and global settings
    const analyticsRes = await request(app)
      .get('/api/super-admin/analytics')
      .set('Authorization', `Bearer ${superToken}`);
    assert.equal(analyticsRes.status, 200);
    assert.equal(analyticsRes.body.data.totalUsers, 3);

    const securityRes = await request(app)
      .get('/api/super-admin/security')
      .set('Authorization', `Bearer ${superToken}`);
    assert.equal(securityRes.status, 200);
    assert.equal(securityRes.body.data.suspendedUsers, 1);

    const settingsRes = await request(app)
      .put('/api/super-admin/settings')
      .set('Authorization', `Bearer ${superToken}`)
      .send({ requireProductModeration: true, platformFeePercent: 2.0 });
    assert.equal(settingsRes.status, 200);
    assert.equal(settingsRes.body.data.requireProductModeration, true);

    const auditActions = await AuditLog.find({ actorId: superAdmin._id }).distinct('action');
    assert.ok(auditActions.includes('ADMIN_CREATED'));
    assert.ok(auditActions.includes('ADMIN_PERMISSIONS_UPDATED'));
    assert.ok(auditActions.includes('ADMIN_STATUS_UPDATED'));
    assert.ok(auditActions.includes('GLOBAL_SETTINGS_UPDATED'));
  });
});

