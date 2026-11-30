import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Phase 7: Google OAuth First-Time Profile Setup, Role Selection & Supplier Approval', () => {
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

  it('creates an incomplete non-role profile on first Google login without duplicate race creation and blocks dashboards/APIs', async () => {
    const googleToken = await signSupabaseTestJwt({
      sub: 'google-user-1',
      email: 'asha.kirana@gmail.com',
      emailVerified: true,
      userMetadata: {
        full_name: 'Asha Devi',
        avatar_url: 'https://lh3.googleusercontent.com/a/asha-photo',
      },
    });

    // Simulate simultaneous OAuth callbacks / parallel sync-profile requests
    const [syncA, syncB, syncC] = await Promise.all([
      request(app).post('/api/auth/sync-profile').set('Authorization', `Bearer ${googleToken}`).send({}),
      request(app).post('/api/auth/sync-profile').set('Authorization', `Bearer ${googleToken}`).send({}),
      request(app).post('/api/auth/sync-profile').set('Authorization', `Bearer ${googleToken}`).send({}),
    ]);

    for (const res of [syncA, syncB, syncC]) {
      assert.ok([200, 201].includes(res.status));
      assert.equal(res.body.data.user.profileCompleted, false);
      assert.equal(res.body.data.user.role, null);
      assert.equal(res.body.data.user.name, 'Asha Devi');
      assert.equal(res.body.data.user.email, 'asha.kirana@gmail.com');
      assert.equal(res.body.data.user.accountStatus, 'pending_profile');
    }

    assert.equal(await User.countDocuments({ supabaseUserId: 'google-user-1' }), 1);

    // /api/auth/me works so frontend can redirect to /complete-profile on refresh
    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${googleToken}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.profileCompleted, false);
    assert.equal(meRes.body.data.role, null);

    // Incomplete user cannot access cart, orders, deliveries, or supplier APIs
    const cartBlocked = await request(app).get('/api/cart').set('Authorization', `Bearer ${googleToken}`);
    assert.equal(cartBlocked.status, 403);
    assert.equal(cartBlocked.body.code, 'PROFILE_INCOMPLETE');

    const ordersBlocked = await request(app).get('/api/orders').set('Authorization', `Bearer ${googleToken}`);
    assert.equal(ordersBlocked.status, 403);
    assert.equal(ordersBlocked.body.code, 'PROFILE_INCOMPLETE');
  });

  it('rejects public admin/delivery self-selection and validates required onboarding fields', async () => {
    const token = await signSupabaseTestJwt({
      sub: 'google-user-2',
      email: 'validator@gmail.com',
      emailVerified: true,
      userMetadata: { full_name: 'Validator User' },
    });

    await request(app).post('/api/auth/sync-profile').set('Authorization', `Bearer ${token}`).send({});

    const validBase = {
      username: 'validator_user',
      name: 'Validator User',
      phone: '9876543210',
      address: '12 Main Bazaar Road',
      village: 'Rampur',
      district: 'Sitapur',
      state: 'Uttar Pradesh',
      pinCode: '261001',
      shopName: 'Valid Kirana',
      shopType: 'Kirana / General Store',
    };

    const blockedAdmin = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validBase, role: 'admin' });
    assert.equal(blockedAdmin.status, 403);

    const blockedDelivery = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validBase, role: 'delivery' });
    assert.equal(blockedDelivery.status, 403);

    const badPin = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validBase, role: 'shopkeeper', pinCode: '123' });
    assert.equal(badPin.status, 400);

    const missingCategories = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...validBase,
        role: 'supplier',
        company: 'Agro Co',
        businessType: 'Wholesale Trader',
        productCategories: [],
      });
    assert.equal(missingCategories.status, 400);
  });

  it('completes Google shopkeeper registration, skips onboarding on repeat login/refresh, and blocks invalid role changes', async () => {
    const token = await signSupabaseTestJwt({
      sub: 'google-sk-1',
      email: 'ramesh.google@gmail.com',
      emailVerified: true,
      userMetadata: { full_name: 'Ramesh Yadav' },
    });

    const completeRes = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        role: 'shopkeeper',
        username: 'ramesh_yadav',
        name: 'Ramesh Yadav',
        phone: '+91 9876543210',
        shopName: 'Yadav Kirana Mart',
        shopType: 'Kirana / General Store',
        address: 'Near Bus Stand, Ward 4',
        village: 'Rampur',
        district: 'Sitapur',
        state: 'Uttar Pradesh',
        pinCode: '261001',
        gstNumber: '09AAACH7409R1ZZ',
      });

    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.data.user.role, 'shopkeeper');
    assert.equal(completeRes.body.data.user.profileCompleted, true);
    assert.equal(completeRes.body.data.user.accountStatus, 'active');
    assert.equal(completeRes.body.data.user.verificationStatus, 'verified');
    assert.equal(completeRes.body.data.user.pinCode, '261001');

    // Repeat Google login / page refresh
    const repeatSync = await request(app)
      .post('/api/auth/sync-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(repeatSync.status, 200);
    assert.equal(repeatSync.body.data.profileCompleted, true);
    assert.equal(repeatSync.body.data.user.role, 'shopkeeper');

    // Shopkeeper can access cart right away
    const cartRes = await request(app).get('/api/cart').set('Authorization', `Bearer ${token}`);
    assert.equal(cartRes.status, 200);

    // Invalid role change via general profile update
    const patchRole = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'admin', name: 'Hacked' });
    assert.equal(patchRole.status, 403);
    assert.equal(patchRole.body.code, 'ROLE_IMMUTABLE');

    // Invalid re-submission of complete-profile to switch role
    const recompl = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        role: 'supplier',
        username: 'ramesh_yadav',
        name: 'Ramesh Yadav',
        phone: '9876543210',
        address: 'Near Bus Stand, Ward 4',
        village: 'Rampur',
        district: 'Sitapur',
        state: 'Uttar Pradesh',
        pinCode: '261001',
        company: 'Fake Co',
        businessType: 'Manufacturer',
        productCategories: ['Rice & Grains'],
      });
    assert.equal(recompl.status, 403);
    assert.equal(recompl.body.code, 'PROFILE_ALREADY_COMPLETED');
  });

  it('creates pending supplier on Google onboarding, enforces pending block in Express, and unlocks operations after admin approval', async () => {
    const adminToken = await signSupabaseTestJwt({
      sub: 'admin-supa-1',
      email: 'opsadmin@sajhasupply.com',
      emailVerified: true,
    });
    await User.create({
      supabaseUserId: 'admin-supa-1',
      authProvider: 'supabase',
      name: 'Ops Admin',
      email: 'opsadmin@sajhasupply.com',
      role: 'admin',
      profileCompleted: true,
      accountStatus: 'active',
      verificationStatus: 'verified',
      isEmailVerified: true,
    });

    const supToken = await signSupabaseTestJwt({
      sub: 'google-sup-1',
      email: 'bharat.wholesale@gmail.com',
      emailVerified: true,
      userMetadata: { full_name: 'Priya Distributors' },
    });

    // Optional verification document upload
    const pdfBytes = Buffer.from('%PDF-1.4 mock certificate', 'utf8');
    const docUpload = await request(app)
      .post('/api/auth/onboarding-upload')
      .set('Authorization', `Bearer ${supToken}`)
      .field('kind', 'verification_doc')
      .attach('file', pdfBytes, 'gst-cert.pdf');
    assert.equal(docUpload.status, 201);
    assert.ok(docUpload.body.data.url.startsWith('/uploads/verification-docs/'));

    const completeSup = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${supToken}`)
      .send({
        role: 'supplier',
        username: 'priya_dist',
        name: 'Priya Nair',
        phone: '9432156789',
        company: 'Bharat Agro Wholesale',
        businessType: 'Authorized Distributor',
        address: 'Plot 44, Mandi Yard Phase 2',
        village: 'Lucknow',
        district: 'Lucknow',
        state: 'Uttar Pradesh',
        pinCode: '226001',
        gstNumber: '09AAACB1234F1Z5',
        productCategories: ['Rice & Grains', 'Cooking Oil'],
        verificationDocumentUrls: [docUpload.body.data.url],
      });

    assert.equal(completeSup.status, 200);
    assert.equal(completeSup.body.data.user.role, 'supplier');
    assert.equal(completeSup.body.data.user.profileCompleted, true);
    assert.equal(completeSup.body.data.user.accountStatus, 'pending');
    assert.equal(completeSup.body.data.user.verificationStatus, 'pending');

    const supplierId = completeSup.body.data.user.id;

    // Pending supplier must be blocked on supplier business operations by Express
    const blockedCreateProduct = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${supToken}`)
      .send({
        name: 'Sona Masoori Rice 25kg',
        category: 'Rice & Grains',
        price: 1200,
        wholesalePrice: 1050,
        availableStock: 100,
      });
    assert.equal(blockedCreateProduct.status, 403);
    assert.equal(blockedCreateProduct.body.code, 'ACCOUNT_NOT_VERIFIED');

    const blockedOrders = await request(app).get('/api/orders').set('Authorization', `Bearer ${supToken}`);
    assert.equal(blockedOrders.status, 403);
    assert.equal(blockedOrders.body.code, 'ACCOUNT_NOT_VERIFIED');

    const blockedMineProducts = await request(app).get('/api/products?mine=true').set('Authorization', `Bearer ${supToken}`);
    assert.equal(blockedMineProducts.status, 403);
    assert.equal(blockedMineProducts.body.code, 'ACCOUNT_NOT_VERIFIED');

    // Admin approves supplier
    const approveRes = await request(app)
      .patch(`/api/admin/users/${supplierId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'verified' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.accountStatus, 'active');
    assert.equal(approveRes.body.data.verificationStatus, 'verified');

    // Repeat Google login / refresh session sees approved status
    const meApproved = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${supToken}`);
    assert.equal(meApproved.status, 200);
    assert.equal(meApproved.body.data.accountStatus, 'active');
    assert.equal(meApproved.body.data.verificationStatus, 'verified');

    // Approved supplier can now execute supplier business operations
    const createdProduct = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${supToken}`)
      .send({
        name: 'Sona Masoori Rice 25kg',
        category: 'Rice & Grains',
        price: 1200,
        wholesalePrice: 1050,
        availableStock: 100,
      });
    assert.equal(createdProduct.status, 201);

    const allowedOrders = await request(app).get('/api/orders').set('Authorization', `Bearer ${supToken}`);
    assert.equal(allowedOrders.status, 200);
  });

  it('keeps legacy MongoDB records without profileCompleted field backward-compatible', async () => {
    const legacyToken = await signSupabaseTestJwt({
      sub: 'legacy-google-user',
      email: 'legacyshop@example.com',
      emailVerified: true,
    });
    await User.create({
      supabaseUserId: 'legacy-google-user',
      authProvider: 'supabase',
      name: 'Legacy Shop',
      email: 'legacyshop@example.com',
      role: 'shopkeeper',
      accountStatus: 'active',
      verificationStatus: 'verified',
      isEmailVerified: true,
    });

    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${legacyToken}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.profileCompleted, true);

    const cartRes = await request(app).get('/api/cart').set('Authorization', `Bearer ${legacyToken}`);
    assert.equal(cartRes.status, 200);
  });
});
