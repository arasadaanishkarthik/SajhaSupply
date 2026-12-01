import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Dispute from '../src/models/Dispute.js';
import AuditLog from '../src/models/AuditLog.js';
import VillageHub from '../src/models/VillageHub.js';
import Review from '../src/models/Review.js';
import PaymentTransaction from '../src/models/PaymentTransaction.js';
import { seedDemoData } from '../src/scripts/seedDemo.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Phase 1: Supabase JWT Verification, Profile Sync, Legacy Migration & Isolation', () => {
  before(async () => {
    await startTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    process.env.NODE_ENV = 'test';
    process.env.ENABLE_DEMO_ACCOUNTS = 'true';
  });

  after(async () => {
    await stopTestDb();
  });

  it('rejects invalid, expired, wrong-issuer, and unsynced Supabase tokens', async () => {
    const badSig = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-jwt');
    assert.equal(badSig.status, 401);

    const expiredToken = await signSupabaseTestJwt({
      sub: 'supa-expired',
      email: 'exp@example.com',
      expiresIn: 'expired',
    });
    const expRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expiredToken}`);
    assert.equal(expRes.status, 401);

    const wrongIssuer = await signSupabaseTestJwt({
      sub: 'supa-wrong-iss',
      email: 'iss@example.com',
      issuer: 'https://evil.supabase.co/auth/v1',
    });
    const issRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${wrongIssuer}`);
    assert.equal(issRes.status, 401);

    const unsyncedToken = await signSupabaseTestJwt({
      sub: 'supa-unsynced',
      email: 'unsynced@example.com',
    });
    const unsyncedRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${unsyncedToken}`);
    assert.equal(unsyncedRes.status, 403);
    assert.equal(unsyncedRes.body.code, 'PROFILE_NOT_SYNCED');
  });

  it('provisions MongoDB profiles on sync-profile, blocks admin self-registration, and revokes on logout', async () => {
    const adminAttemptToken = await signSupabaseTestJwt({
      sub: 'supa-attacker',
      email: 'attacker@example.com',
    });
    const blocked = await request(app)
      .post('/api/auth/sync-profile')
      .set('Authorization', `Bearer ${adminAttemptToken}`)
      .send({ name: 'Attacker', role: 'admin' });
    assert.equal(blocked.status, 403);

    const skToken = await signSupabaseTestJwt({
      sub: 'supa-sk-1',
      email: 'kiran@example.com',
      emailVerified: true,
      jti: 'jti-logout-test',
    });

    const syncRes = await request(app)
      .post('/api/auth/sync-profile')
      .set('Authorization', `Bearer ${skToken}`)
      .send({ name: 'Kiran Shop' });
    assert.equal(syncRes.status, 201);
    assert.equal(syncRes.body.data.user.supabaseUserId, 'supa-sk-1');
    assert.equal(syncRes.body.data.user.role, null);

    const registered = await request(app)
      .post('/api/auth/register/shopkeeper')
      .set('Authorization', `Bearer ${skToken}`)
      .send({
        username: 'kiran_shop',
        name: 'Kiran Shop',
        phone: '9876543210',
        shopName: 'Kiran General Store',
        shopType: 'Kirana',
        village: 'Rampur',
        district: 'Sitapur',
        state: 'Uttar Pradesh',
        pinCode: '261001',
      });
    assert.equal(registered.status, 201);
    assert.equal(registered.body.data.user.role, 'shopkeeper');
    assert.equal(registered.body.data.user.businessProfile.shopName, 'Kiran General Store');

    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${skToken}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.email, 'kiran@example.com');

    const adminRoute = await request(app).get('/api/auth/admin-only').set('Authorization', `Bearer ${skToken}`);
    assert.equal(adminRoute.status, 403);

    const logoutRes = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${skToken}`);
    assert.equal(logoutRes.status, 200);

    const afterLogout = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${skToken}`);
    assert.equal(afterLogout.status, 401);
  });

  it('safely links legacy MongoDB admin/users by verified email without overwriting roles', async () => {
    await User.create({
      name: 'Legacy Admin',
      email: 'legacyadmin@example.com',
      role: 'admin',
      authProvider: 'legacy',
      accountStatus: 'active',
      verificationStatus: 'verified',
    });

    // Unverified Supabase token cannot hijack legacy account
    const unverifiedToken = await signSupabaseTestJwt({
      sub: 'supa-legacy-admin',
      email: 'legacyadmin@example.com',
      emailVerified: false,
    });
    const blockedLink = await request(app)
      .post('/api/auth/sync-profile')
      .set('Authorization', `Bearer ${unverifiedToken}`)
      .send({});
    assert.equal(blockedLink.status, 403);

    // Verified Supabase token links cleanly and preserves admin role
    const verifiedToken = await signSupabaseTestJwt({
      sub: 'supa-legacy-admin',
      email: 'legacyadmin@example.com',
      emailVerified: true,
    });
    const linked = await request(app)
      .post('/api/auth/sync-profile')
      .set('Authorization', `Bearer ${verifiedToken}`)
      .send({});
    assert.equal(linked.status, 200);
    assert.equal(linked.body.data.linkedLegacy, true);
    assert.equal(linked.body.data.user.role, 'admin');

    const adminCheck = await request(app)
      .get('/api/auth/admin-only')
      .set('Authorization', `Bearer ${verifiedToken}`);
    assert.equal(adminCheck.status, 200);
  });

  it('rejects suspended/disabled accounts and seeds repeatable demo profiles', async () => {
    const first = await seedDemoData();
    const second = await seedDemoData();
    assert.equal(Object.keys(first.users).length, 6);
    assert.equal(Object.keys(second.users).length, 6);
    assert.equal(await User.countDocuments({ isDemo: true }), 6);
    assert.equal(await User.countDocuments({ isDemo: true, username: { $exists: true } }), 6);

    const demoAccounts = await request(app).get('/api/auth/demo-accounts');
    assert.equal(demoAccounts.status, 200);
    assert.equal(demoAccounts.body.data.accounts.length, 6);
    assert.deepEqual(
      demoAccounts.body.data.accounts.map((account) => account.role).sort(),
      ['admin', 'delivery', 'moderator', 'shopkeeper', 'super_admin', 'supplier'],
    );
    assert.ok(demoAccounts.body.data.accounts.every((account) => account.username));
    assert.ok(demoAccounts.body.data.accounts.every((account) => !('password' in account)));
    assert.equal(await VillageHub.countDocuments({ isDemo: true }), 5);
    assert.equal(await Dispute.countDocuments({ isDemo: true }), 2);
    assert.equal(await AuditLog.countDocuments({ isDemo: true }), 2);
    assert.equal(await Review.countDocuments({ isDemo: true }), 3);
    assert.equal(await PaymentTransaction.countDocuments({ isDemo: true }), 2);

    const demoDeliveryToken = await signSupabaseTestJwt({
      sub: 'demo-supabase-delivery',
      email: 'delivery@sajhasupply.demo',
      emailVerified: true,
    });
    const deliveryStats = await request(app)
      .get('/api/deliveries/stats')
      .set('Authorization', `Bearer ${demoDeliveryToken}`);
    assert.equal(deliveryStats.status, 200);
    assert.equal(deliveryStats.body.data.delivered, 1);
    assert.equal(deliveryStats.body.data.active, 1);

    const demoAdminToken = await signSupabaseTestJwt({
      sub: 'demo-supabase-admin',
      email: 'admin@sajhasupply.demo',
      emailVerified: true,
    });
    const adminRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${demoAdminToken}`);
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.data.role, 'admin');
    assert.equal(adminRes.body.data.isDemo, true);

    const overview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${demoAdminToken}`);
    assert.equal(overview.status, 200);
    assert.equal(overview.body.data.stats.totalOrders, 2);
    assert.ok(overview.body.data.stats.totalProducts > 0);

    const disputes = await request(app)
      .get('/api/admin/disputes')
      .set('Authorization', `Bearer ${demoAdminToken}`);
    assert.equal(disputes.body.data.length, 2);

    const hubs = await request(app)
      .get('/api/admin/villages')
      .set('Authorization', `Bearer ${demoAdminToken}`);
    assert.equal(hubs.body.data.length, 5);

    const auditLogs = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${demoAdminToken}`);
    assert.equal(auditLogs.body.data.length, 2);

    await User.updateOne(
      { supabaseUserId: 'demo-supabase-admin' },
      { $set: { isSuspended: true, accountStatus: 'suspended' } },
    );
    const suspRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${demoAdminToken}`);
    assert.equal(suspRes.status, 403);
  });
});
