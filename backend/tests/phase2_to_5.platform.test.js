import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Notification from '../src/models/Notification.js';
import { seedDemoData } from '../src/scripts/seedDemo.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

async function registerViaSupabase({ sub, name, email, role, village = 'Rampur', company = '', emailVerified = true }) {
  const token = await signSupabaseTestJwt({ sub, email, emailVerified });
  const username = `test_${sub.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`.slice(0, 24);
  const registration = role === 'supplier'
    ? {
        username, name, phone: '9876543210', companyName: company || 'Test Supplier',
        supplierType: 'Wholesale Trader', businessAddress: 'Test Business Address',
        village, district: 'Test District', state: 'Uttar Pradesh', pinCode: '261001',
      }
    : {
        username, name, phone: '9876543210', shopName: 'Test Shop', shopType: 'Kirana',
        village, district: 'Test District', state: 'Uttar Pradesh', pinCode: '261001',
      };
  const res = await request(app)
    .post(`/api/auth/register/${role}`)
    .set('Authorization', `Bearer ${token}`)
    .send(registration);
  assert.ok([200, 201].includes(res.status));
  return { user: res.body.data.user, token };
}

describe('Phases 2-5: Marketplace, Cart, Collective Buying, Orders, Delivery, Notifications & Admin', () => {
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

  it('enforces email verification before group creation or checkout', async () => {
    const sup = await registerViaSupabase({ sub: 'sup-1', name: 'Sup One', email: 'sup1@example.com', role: 'supplier', company: 'Agro Hub' });
    await User.updateOne({ _id: sup.user.id }, { $set: { verificationStatus: 'verified', accountStatus: 'active' } });

    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${sup.token}`)
      .send({
        name: 'Mustard Oil 1L',
        category: 'Cooking Oil',
        price: 150,
        wholesalePrice: 120,
        minimumOrderQuantity: 10,
        availableStock: 500,
        unit: 'bottle',
      });
    assert.equal(prodRes.status, 201);

    const unverified = await registerViaSupabase({
      sub: 'sk-unv',
      name: 'Unverified Shop',
      email: 'unv@example.com',
      role: 'shopkeeper',
      village: 'Rampur',
      emailVerified: false,
    });

    await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${unverified.token}`)
      .send({ productId: prodRes.body.data.id, quantity: 2 });

    const checkoutBlocked = await request(app)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${unverified.token}`)
      .send({});
    assert.equal(checkoutBlocked.status, 403);
    assert.equal(checkoutBlocked.body.code, 'EMAIL_NOT_VERIFIED');

    const groupBlocked = await request(app)
      .post('/api/group-orders')
      .set('Authorization', `Bearer ${unverified.token}`)
      .send({
        productId: prodRes.body.data.id,
        targetQty: 50,
        initialQty: 10,
        deadline: new Date(Date.now() + 86400000).toISOString(),
      });
    assert.equal(groupBlocked.status, 403);
  });

  it('runs end-to-end collective buying, price locking, order & invoice generation, delivery proof, and notifications', async () => {
    const sup = await registerViaSupabase({ sub: 'sup-2', name: 'Sup Two', email: 'sup2@example.com', role: 'supplier', company: 'Grain Mills' });
    const delToken = await signSupabaseTestJwt({ sub: 'del-1', email: 'driver@example.com', emailVerified: true });
    const delUser = await User.create({
      supabaseUserId: 'del-1',
      authProvider: 'supabase',
      name: 'Driver Raj',
      email: 'driver@example.com',
      role: 'delivery',
      vehicleType: 'Tempo',
      profileCompleted: true,
      verificationStatus: 'verified',
      accountStatus: 'active',
      isEmailVerified: true,
    });
    const del = { user: { id: delUser._id.toString() }, token: delToken };
    await User.updateOne({ _id: sup.user.id }, { $set: { verificationStatus: 'verified', accountStatus: 'active' } });

    const sk1 = await registerViaSupabase({ sub: 'sk-1', name: 'Shop A', email: 'shopa@example.com', role: 'shopkeeper', village: 'Rampur' });
    const sk2 = await registerViaSupabase({ sub: 'sk-2', name: 'Shop B', email: 'shopb@example.com', role: 'shopkeeper', village: 'Shivpur' });

    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${sup.token}`)
      .send({
        name: 'Aashirvaad Atta 5kg',
        category: 'Rice & Grains',
        price: 220,
        wholesalePrice: 195,
        minimumOrderQuantity: 20,
        availableStock: 300,
        lowStockThreshold: 250,
        bulkTiers: [
          { minQty: 50, price: 200, label: 'Bronze' },
          { minQty: 100, price: 185, label: 'Gold' },
        ],
      });
    assert.equal(prodRes.status, 201);
    const productId = prodRes.body.data.id;

    const pngBytes = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de', 'hex');
    const uploadRes = await request(app)
      .post('/api/products/upload-image')
      .set('Authorization', `Bearer ${sup.token}`)
      .field('productId', productId)
      .attach('image', pngBytes, 'atta.png');
    assert.equal(uploadRes.status, 201);
    assert.ok(uploadRes.body.data.url.startsWith('/uploads/products/'));

    const createGroup = await request(app)
      .post('/api/group-orders')
      .set('Authorization', `Bearer ${sk1.token}`)
      .send({
        productId,
        targetQty: 100,
        initialQty: 60,
        deadline: new Date(Date.now() + 86400000).toISOString(),
        deliveryMode: 'collection_point',
      });
    assert.equal(createGroup.status, 201);
    const groupId = createGroup.body.data.id;

    const joinRes = await request(app)
      .post(`/api/group-orders/${groupId}/join`)
      .set('Authorization', `Bearer ${sk2.token}`)
      .send({ quantity: 40 });
    assert.equal(joinRes.status, 200);
    assert.equal(joinRes.body.data.currentQty, 100);
    assert.equal(joinRes.body.data.status, 'target_achieved');
    assert.equal(joinRes.body.data.effectiveBulkPrice, 185);

    const acceptRes = await request(app)
      .post(`/api/group-orders/${groupId}/supplier-action`)
      .set('Authorization', `Bearer ${sup.token}`)
      .send({ action: 'accept' });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.body.data.status, 'confirmed');
    assert.equal(acceptRes.body.data.lockedBulkPrice, 185);

    const prodAfter = await Product.findById(productId);
    assert.equal(prodAfter.availableStock, 200);

    const skOrders = await request(app).get('/api/orders').set('Authorization', `Bearer ${sk1.token}`);
    assert.equal(skOrders.status, 200);
    assert.equal(skOrders.body.data.length, 1);
    assert.equal(skOrders.body.data[0].subtotalAmount, 60 * 185);

    const invRes = await request(app)
      .get(`/api/orders/${skOrders.body.data[0].id}/invoice`)
      .set('Authorization', `Bearer ${sk1.token}`);
    assert.equal(invRes.status, 200);
    assert.equal(invRes.body.data.totalSavings, 60 * (220 - 185));

    const delList = await request(app).get('/api/deliveries').set('Authorization', `Bearer ${del.token}`);
    assert.equal(delList.status, 200);
    const delId = delList.body.data[0].id;

    assert.equal((await request(app).post(`/api/deliveries/${delId}/respond`).set('Authorization', `Bearer ${del.token}`).send({ action: 'accept' })).status, 200);
    assert.equal((await request(app).patch(`/api/deliveries/${delId}/status`).set('Authorization', `Bearer ${del.token}`).send({ status: 'picked_up' })).status, 200);
    assert.equal((await request(app).patch(`/api/deliveries/${delId}/status`).set('Authorization', `Bearer ${del.token}`).send({ status: 'in_transit' })).status, 200);

    const podRes = await request(app)
      .post(`/api/deliveries/${delId}/proof`)
      .set('Authorization', `Bearer ${del.token}`)
      .attach('photo', pngBytes, 'pod.png');
    assert.equal(podRes.status, 201);

    const deliverRes = await request(app)
      .patch(`/api/deliveries/${delId}/status`)
      .set('Authorization', `Bearer ${del.token}`)
      .send({ status: 'delivered', recipientName: 'Shop A Coordinator' });
    assert.equal(deliverRes.status, 200);
    assert.equal(deliverRes.body.data.status, 'delivered');

    const notifRes = await request(app).get('/api/notifications').set('Authorization', `Bearer ${sk1.token}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.data.items.length >= 3);
    assert.ok(await Notification.exists({ userId: sup.user.id, type: 'stock_alert' }));
  });

  it('isolates demo data and blocks demo admin from changing production settings', async () => {
    await seedDemoData();

    const demoAdminToken = await signSupabaseTestJwt({
      sub: 'demo-supabase-admin',
      email: 'admin@sajhasupply.demo',
      emailVerified: true,
    });

    const realSup = await registerViaSupabase({ sub: 'sup-real', name: 'Real Sup', email: 'realsup@example.com', role: 'supplier', company: 'Real Co' });
    await User.updateOne({ _id: realSup.user.id }, { $set: { verificationStatus: 'verified', accountStatus: 'active' } });
    await request(app).post('/api/products').set('Authorization', `Bearer ${realSup.token}`).send({
      name: 'Real Product',
      category: 'Snacks',
      price: 50,
      wholesalePrice: 40,
      availableStock: 100,
    });

    const demoUsers = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${demoAdminToken}`);
    assert.equal(demoUsers.status, 200);
    assert.ok(demoUsers.body.data.every((u) => u.isDemo === true));

    const settingsMutation = await request(app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${demoAdminToken}`)
      .send({ platformFeePercent: 5.0 });
    assert.equal(settingsMutation.status, 403);
  });
});
