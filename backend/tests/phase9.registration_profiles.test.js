import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { setPasswordAuthForTest } from '../src/controllers/authController.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Role-specific Supabase registration profiles', () => {
  before(async () => {
    await startTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    setPasswordAuthForTest(null);
  });

  after(async () => {
    setPasswordAuthForTest(null);
    await stopTestDb();
  });

  it('stores the three public role profiles under one user record with server-selected roles', async () => {
    const cases = [
      {
        role: 'shopkeeper',
        sub: 'shop-register',
        email: 'shop-register@example.com',
        username: 'shop_register',
        profile: {
          shopName: 'Valley General Store',
          shopType: 'Kirana',
          village: 'Rampur',
          district: 'Sitapur',
          state: 'Uttar Pradesh',
          pinCode: '261001',
        },
        body: { shopName: 'Valley General Store', shopType: 'Kirana' },
      },
      {
        role: 'supplier',
        sub: 'supplier-register',
        email: 'supplier-register@example.com',
        username: 'supplier_register',
        profile: {
          companyName: 'Valley Foods',
          supplierType: 'Distributor',
          businessAddress: 'Market Road Warehouse',
          village: 'Rampur',
          district: 'Sitapur',
          state: 'Uttar Pradesh',
          pinCode: '261001',
          businessDescription: 'Regional food supplier',
        },
        body: {
          companyName: 'Valley Foods',
          supplierType: 'Distributor',
          businessAddress: 'Market Road Warehouse',
          businessDescription: 'Regional food supplier',
        },
      },
      {
        role: 'delivery',
        sub: 'delivery-register',
        email: 'delivery-register@example.com',
        username: 'delivery_register',
        profile: {
          vehicleType: 'Motorcycle',
          vehicleNumber: 'UP32AB1234',
          licenseNumber: 'DL1234567890',
          village: 'Rampur',
          district: 'Sitapur',
          state: 'Uttar Pradesh',
          pinCode: '261001',
        },
        body: {
          vehicleType: 'Motorcycle',
          vehicleNumber: 'up32ab1234',
          licenseNumber: 'dl1234567890',
        },
      },
    ];

    for (const item of cases) {
      const token = await signSupabaseTestJwt({
        sub: item.sub,
        email: item.email,
        emailVerified: true,
      });
      const response = await request(app)
        .post(`/api/auth/register/${item.role}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          email: item.email,
          username: item.username,
          name: `${item.role} member`,
          phone: '9876543210',
          village: 'Rampur',
          district: 'Sitapur',
          state: 'Uttar Pradesh',
          pinCode: '261001',
          ...item.body,
        });

      assert.equal(response.status, 201, response.body.message);
      assert.equal(response.body.data.user.role, item.role);
      assert.equal(response.body.data.user.profileCompleted, true);
      assert.equal(response.body.data.user.email, item.email);
      const stored = await User.findById(response.body.data.user.id).select('+passwordHash').lean();
      const nestedKey = item.role === 'shopkeeper'
        ? 'businessProfile'
        : item.role === 'supplier'
          ? 'supplierProfile'
          : 'deliveryProfile';
      assert.deepEqual(stored[nestedKey].toObject ? stored[nestedKey].toObject() : stored[nestedKey], item.profile);
      assert.equal(stored.passwordHash, undefined);
      assert.equal(stored.password, undefined);
      assert.equal(stored.accountStatus, item.role === 'shopkeeper' ? 'active' : 'pending');
    }

    assert.equal(await User.countDocuments({}), 3);
  });

  it('rejects duplicate email, duplicate username, incomplete profiles, and endpoint role spoofing', async () => {
    const tokenA = await signSupabaseTestJwt({ sub: 'profile-a', email: 'profile-a@example.com', emailVerified: true });
    const validBody = {
      username: 'unique_store',
      name: 'Unique Store',
      phone: '9876543210',
      shopName: 'Unique Store',
      shopType: 'Kirana',
      village: 'Rampur',
      district: 'Sitapur',
      state: 'Uttar Pradesh',
      pinCode: '261001',
    };
    const first = await request(app)
      .post('/api/auth/register/shopkeeper')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(validBody);
    assert.equal(first.status, 201);

    const tokenDuplicateEmail = await signSupabaseTestJwt({
      sub: 'profile-b',
      email: 'profile-a@example.com',
      emailVerified: true,
    });
    const duplicateEmail = await request(app)
      .post('/api/auth/register/shopkeeper')
      .set('Authorization', `Bearer ${tokenDuplicateEmail}`)
      .send({ ...validBody, username: 'second_store' });
    assert.equal(duplicateEmail.status, 409);

    const tokenDuplicateUsername = await signSupabaseTestJwt({
      sub: 'profile-c',
      email: 'profile-c@example.com',
      emailVerified: true,
    });
    const duplicateUsername = await request(app)
      .post('/api/auth/register/shopkeeper')
      .set('Authorization', `Bearer ${tokenDuplicateUsername}`)
      .send({ ...validBody, name: 'Another Store' });
    assert.equal(duplicateUsername.status, 409);

    const incomplete = await request(app)
      .post('/api/auth/register/shopkeeper')
      .set('Authorization', `Bearer ${tokenDuplicateUsername}`)
      .send({ ...validBody, username: 'incomplete_store', pinCode: '123' });
    assert.equal(incomplete.status, 400);

    const spoofedRole = await request(app)
      .post('/api/auth/register/supplier')
      .set('Authorization', `Bearer ${tokenDuplicateUsername}`)
      .send({
        ...validBody,
        role: 'shopkeeper',
        companyName: 'Another Supplier',
        supplierType: 'Distributor',
        businessAddress: 'Warehouse Road',
      });
    assert.equal(spoofedRole.status, 400);
    assert.equal(spoofedRole.body.code, 'ROLE_MISMATCH');
  });

  it('checks role-specific username login and keeps admin provisioning private', async () => {
    const accounts = [
      { role: 'shopkeeper', sub: 'login-shop', email: 'login-shop@example.com', username: 'login_shop' },
      { role: 'supplier', sub: 'login-supplier', email: 'login-supplier@example.com', username: 'login_supplier' },
      { role: 'delivery', sub: 'login-delivery', email: 'login-delivery@example.com', username: 'login_delivery' },
    ];
    const sessions = new Map();
    for (const account of accounts) {
      const token = await signSupabaseTestJwt({ sub: account.sub, email: account.email, emailVerified: true });
      sessions.set(account.email, token);
      const roleBody = account.role === 'shopkeeper'
        ? { shopName: 'Login Shop', shopType: 'Kirana' }
        : account.role === 'supplier'
          ? { companyName: 'Login Supplier', supplierType: 'Distributor', businessAddress: 'Warehouse Road' }
          : { vehicleType: 'Motorcycle', vehicleNumber: 'UP32AB1234', licenseNumber: 'DL9876543210' };
      const response = await request(app)
        .post(`/api/auth/register/${account.role}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          username: account.username,
          name: 'Login Member',
          phone: '9876543210',
          village: 'Rampur',
          district: 'Sitapur',
          state: 'Uttar Pradesh',
          pinCode: '261001',
          ...roleBody,
        });
      assert.equal(response.status, 201, response.body.message);
    }

    setPasswordAuthForTest(async (email, password) => {
      if (password !== 'Correct#123') return null;
      const accessToken = sessions.get(email);
      return accessToken ? { access_token: accessToken, refresh_token: 'refresh-test', expires_in: 3600 } : null;
    });

    for (const account of accounts) {
      const response = await request(app)
        .post('/api/auth/username-login')
        .send({ username: account.username, password: 'Correct#123', role: account.role });
      assert.equal(response.status, 200);
      assert.equal(response.body.data.user.role, account.role);
    }

    const wrongPassword = await request(app)
      .post('/api/auth/username-login')
      .send({ username: 'login_shop', password: 'Wrong#123', role: 'shopkeeper' });
    assert.equal(wrongPassword.status, 401);

    const crossRole = await request(app)
      .post('/api/auth/username-login')
      .send({ username: 'login_supplier', password: 'Correct#123', role: 'shopkeeper' });
    assert.equal(crossRole.status, 403);
    assert.equal(crossRole.body.code, 'ROLE_MISMATCH');

    const adminToken = await signSupabaseTestJwt({
      sub: 'private-admin',
      email: 'admin@example.com',
      emailVerified: true,
    });
    await User.create({
      supabaseUserId: 'private-admin',
      name: 'Configured Admin',
      email: 'admin@example.com',
      username: 'configured_admin',
      role: 'admin',
      profileCompleted: true,
      accountStatus: 'active',
      verificationStatus: 'verified',
      isEmailVerified: true,
    });
    const publicAdminRegister = await request(app)
      .post('/api/auth/register/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: 'new_admin', name: 'New Admin' });
    assert.equal(publicAdminRegister.status, 404);

    const deniedAdminAccess = await request(app)
      .get('/api/auth/admin-only')
      .set('Authorization', `Bearer ${sessions.get('login-shop@example.com')}`);
    assert.equal(deniedAdminAccess.status, 403);
    const grantedAdminAccess = await request(app)
      .get('/api/auth/admin-only')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(grantedAdminAccess.status, 200);
  });
});
