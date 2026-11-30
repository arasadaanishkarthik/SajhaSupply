import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Phase 5: Delivery Features (Assignment, Pickup, Progress, Verification Code & History)', () => {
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

  it('completes end-to-end delivery assignment, pickup, transit, code verification, and history', async () => {
    const [admin, producer, buyer, partner] = await User.create([
      {
        supabaseUserId: 'p5-admin',
        name: 'Admin',
        email: 'p5admin@sajhasupply.in',
        role: 'admin',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p5-prod',
        name: 'Farmer',
        email: 'p5prod@sajhasupply.in',
        role: 'producer',
        company: 'Kaveri Farms',
        village: 'Nalgonda',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p5-buyer',
        name: 'Buyer',
        email: 'p5buyer@sajhasupply.in',
        role: 'buyer',
        shopName: 'Nalgonda Mart',
        village: 'Nalgonda',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p5-del',
        name: 'Raju Rider',
        email: 'p5del@sajhasupply.in',
        role: 'delivery',
        vehicleType: 'Mini Van',
        vehicleNumber: 'TS05AB1234',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
    ]);

    const adminToken = await signSupabaseTestJwt({ sub: admin.supabaseUserId, email: admin.email, emailVerified: true });
    const buyerToken = await signSupabaseTestJwt({ sub: buyer.supabaseUserId, email: buyer.email, emailVerified: true });
    const delToken = await signSupabaseTestJwt({ sub: partner.supabaseUserId, email: partner.email, emailVerified: true });

    const product = await Product.create({
      name: 'Basmati Rice',
      category: 'Grains',
      price: 120,
      wholesalePrice: 100,
      availableStock: 100,
      supplierUserId: producer._id,
      supplierId: producer._id.toString(),
    });

    const order = await Order.create({
      orderNumber: 'ORD-P5-1001',
      orderType: 'individual',
      shopkeeperId: buyer._id,
      shopkeeperName: buyer.name,
      village: 'Nalgonda',
      supplierUserId: producer._id,
      supplierName: 'Kaveri Farms',
      items: [
        {
          productId: product._id,
          productName: 'Basmati Rice',
          unit: 'kg',
          quantity: 20,
          retailUnitPrice: 120,
          unitPrice: 100,
          lineTotal: 2000,
        },
      ],
      subtotalAmount: 2000,
      totalAmount: 2000,
      status: 'ready_for_pickup',
    });

    // 1. Admin creates delivery task for ready order
    const createDelRes = await request(app)
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderId: order._id.toString(), pickupLocation: 'Kaveri Farms', dropLocation: 'Nalgonda Mart' });
    assert.equal(createDelRes.status, 201);
    const deliveryId = createDelRes.body.data.id;
    const verificationCode = createDelRes.body.data.verificationCode;
    assert.ok(verificationCode);

    // 2. Admin assigns delivery partner
    const assignRes = await request(app)
      .post(`/api/deliveries/${deliveryId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ deliveryPartnerId: partner._id.toString() });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.body.data.status, 'assigned');

    // 3. Partner views assigned tasks and accepts
    const listRes = await request(app).get('/api/deliveries').set('Authorization', `Bearer ${delToken}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.length, 1);

    const acceptRes = await request(app)
      .post(`/api/deliveries/${deliveryId}/respond`)
      .set('Authorization', `Bearer ${delToken}`)
      .send({ action: 'accept' });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.body.data.status, 'accepted');

    // 4. Partner confirms pickup and updates transit
    const pickupRes = await request(app)
      .patch(`/api/deliveries/${deliveryId}/status`)
      .set('Authorization', `Bearer ${delToken}`)
      .send({ status: 'picked_up', notes: 'Loaded 20 kg' });
    assert.equal(pickupRes.status, 200);

    const transitRes = await request(app)
      .patch(`/api/deliveries/${deliveryId}/status`)
      .set('Authorization', `Bearer ${delToken}`)
      .send({ status: 'in_transit' });
    assert.equal(transitRes.status, 200);

    // 5. Partner verifies delivery using order code (wrong code rejected, right code succeeds)
    const badVerify = await request(app)
      .post(`/api/deliveries/${deliveryId}/verify`)
      .set('Authorization', `Bearer ${delToken}`)
      .send({ verificationCode: '000000' });
    assert.equal(badVerify.status, 400);

    const goodVerify = await request(app)
      .post(`/api/deliveries/${deliveryId}/verify`)
      .set('Authorization', `Bearer ${delToken}`)
      .send({ verificationCode, recipientName: 'Buyer Staff' });
    assert.equal(goodVerify.status, 200);
    assert.equal(goodVerify.body.data.status, 'delivered');
    assert.equal(goodVerify.body.data.verifiedByCode, true);

    // 6. Buyer marks order completed & partner sees delivery in history
    const completeRes = await request(app)
      .post(`/api/orders/${order._id}/complete`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({});
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.data.status, 'completed');

    const historyRes = await request(app).get('/api/deliveries?history=true').set('Authorization', `Bearer ${delToken}`);
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.body.data.length, 1);
    assert.equal(historyRes.body.data[0].status, 'delivered');
  });
});

