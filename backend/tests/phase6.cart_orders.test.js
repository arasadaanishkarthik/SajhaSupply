import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

async function createVerifiedUser({ sub, name, email, role, village = 'Rampur' }) {
  const token = await signSupabaseTestJwt({ sub, email, emailVerified: true });
  const username = `test_${sub.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`.slice(0, 24);
  const registration = role === 'supplier'
    ? {
        username, name, phone: '9876543210', companyName: 'Test Supplier',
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
  assert.ok([200, 201].includes(res.status), res.body?.message);
  return { user: res.body.data.user, token };
}

describe('Phase 6: Cart Sync, Stock Validation, Partial Fulfillment, Invoices & Group Withdrawal', () => {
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

  it('synchronizes cart across Supabase sessions, calculates server tier pricing, and validates stock', async () => {
    const sup = await createVerifiedUser({ sub: 'sup-c', name: 'Sup', email: 'sup@test.com', role: 'supplier' });
    await User.updateOne({ _id: sup.user.id }, { $set: { verificationStatus: 'verified', accountStatus: 'active' } });

    const prod = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${sup.token}`)
      .send({
        name: 'Tata Salt 1kg',
        category: 'Household Essentials',
        price: 24,
        wholesalePrice: 20,
        minimumOrderQuantity: 10,
        availableStock: 15,
      });
    const productId = prod.body.data.id;

    const sk = await createVerifiedUser({ sub: 'sk-c', name: 'Shop', email: 'shop@test.com', role: 'shopkeeper' });

    const addSmall = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${sk.token}`)
      .send({ productId, quantity: 5 });
    assert.equal(addSmall.status, 200);
    assert.equal(addSmall.body.data.totalAmount, 120);

    const addTooMuch = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${sk.token}`)
      .send({ productId, quantity: 12 });
    assert.equal(addTooMuch.status, 409);

    const itemId = addSmall.body.data.items[0].itemId;
    const upd = await request(app)
      .patch(`/api/cart/items/${itemId}`)
      .set('Authorization', `Bearer ${sk.token}`)
      .send({ quantity: 10 });
    assert.equal(upd.status, 200);
    assert.equal(upd.body.data.totalAmount, 200);
    assert.equal(upd.body.data.totalSavings, 40);

    // Second device session for the same Supabase user sees the exact persisted cart
    const secondDeviceToken = await signSupabaseTestJwt({ sub: 'sk-c', email: 'shop@test.com', emailVerified: true });
    const syncedCart = await request(app)
      .get('/api/cart')
      .set('Authorization', `Bearer ${secondDeviceToken}`);
    assert.equal(syncedCart.status, 200);
    assert.equal(syncedCart.body.data.totalItems, 10);
    assert.equal(syncedCart.body.data.totalAmount, 200);

    const checkout = await request(app)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${secondDeviceToken}`)
      .send({ deliveryMode: 'individual' });
    assert.equal(checkout.status, 201);
    const orderId = checkout.body.data.orders[0]._id;

    const invHtml = await request(app)
      .get(`/api/orders/${orderId}/invoice?format=html`)
      .set('Authorization', `Bearer ${sk.token}`);
    assert.equal(invHtml.status, 200);
    assert.match(invHtml.text, /SajhaSupply Tax & Procurement Invoice/);

    const partial = await request(app)
      .post(`/api/orders/${orderId}/supplier-action`)
      .set('Authorization', `Bearer ${sup.token}`)
      .send({ status: 'partially_fulfilled', fulfilledQuantities: { [productId]: 8 } });
    assert.equal(partial.status, 200);
    assert.equal(partial.body.data.status, 'partially_fulfilled');
    assert.equal(partial.body.data.items[0].fulfilledQuantity, 8);
  });

  it('supports participant withdrawal and creator cancellation on active group orders', async () => {
    const sup = await createVerifiedUser({ sub: 'sup-w', name: 'Sup2', email: 'sup2@test.com', role: 'supplier' });
    await User.updateOne({ _id: sup.user.id }, { $set: { verificationStatus: 'verified', accountStatus: 'active' } });
    const prod = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${sup.token}`)
      .send({
        name: 'Toor Dal 1kg',
        category: 'Pulses',
        price: 150,
        wholesalePrice: 130,
        availableStock: 500,
      });

    const sk1 = await createVerifiedUser({ sub: 'sk-w1', name: 'Creator', email: 'c@test.com', role: 'shopkeeper' });
    const sk2 = await createVerifiedUser({ sub: 'sk-w2', name: 'Joiner', email: 'j@test.com', role: 'shopkeeper' });

    const grp = await request(app)
      .post('/api/group-orders')
      .set('Authorization', `Bearer ${sk1.token}`)
      .send({
        productId: prod.body.data.id,
        targetQty: 100,
        initialQty: 30,
        deadline: new Date(Date.now() + 86400000).toISOString(),
      });
    const groupId = grp.body.data.id;

    await request(app)
      .post(`/api/group-orders/${groupId}/join`)
      .set('Authorization', `Bearer ${sk2.token}`)
      .send({ quantity: 20 });

    const withdraw = await request(app)
      .post(`/api/group-orders/${groupId}/withdraw`)
      .set('Authorization', `Bearer ${sk2.token}`);
    assert.equal(withdraw.status, 200);
    assert.equal(withdraw.body.data.currentQty, 30);

    const cancel = await request(app)
      .post(`/api/group-orders/${groupId}/cancel`)
      .set('Authorization', `Bearer ${sk1.token}`)
      .send({ reason: 'No longer needed' });
    assert.equal(cancel.status, 200);
    assert.equal(cancel.body.data.status, 'cancelled');
  });
});
