import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import { initSocket } from '../src/services/socketService.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Phase 7: /api/v1 REST API & Authenticated Socket.IO Real-Time Sync', () => {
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

  it('supports /api/v1 routes for users, products, enquiries, collective contributions, and admin', async () => {
    const [admin, producer, buyer] = await User.create([
      {
        supabaseUserId: 'v1-admin',
        name: 'Admin',
        email: 'v1admin@sajhasupply.in',
        role: 'admin',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'v1-prod',
        name: 'Producer',
        email: 'v1prod@sajhasupply.in',
        role: 'producer',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'v1-buyer',
        name: 'Buyer',
        email: 'v1buyer@sajhasupply.in',
        role: 'buyer',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
    ]);

    const adminToken = await signSupabaseTestJwt({ sub: admin.supabaseUserId, email: admin.email, emailVerified: true });
    const prodToken = await signSupabaseTestJwt({ sub: producer.supabaseUserId, email: producer.email, emailVerified: true });
    const buyerToken = await signSupabaseTestJwt({ sub: buyer.supabaseUserId, email: buyer.email, emailVerified: true });

    const userMe = await request(app).get('/api/v1/users/me').set('Authorization', `Bearer ${buyerToken}`);
    assert.equal(userMe.status, 200);
    assert.equal(userMe.body.data.canonicalRole, 'buyer');

    const patchMe = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ name: 'Buyer Updated' });
    assert.equal(patchMe.status, 200);
    assert.equal(patchMe.body.data.name, 'Buyer Updated');

    const product = await Product.create({
      name: 'V1 Millet',
      category: 'Grains',
      price: 90,
      wholesalePrice: 75,
      availableStock: 100,
      supplierUserId: producer._id,
      supplierId: producer._id.toString(),
    });

    const avail = await request(app)
      .patch(`/api/v1/products/${product._id}/availability`)
      .set('Authorization', `Bearer ${prodToken}`)
      .send({ availableStock: 80 });
    assert.equal(avail.status, 200);
    assert.equal(avail.body.data.availableStock, 80);

    const coll = await request(app)
      .post('/api/v1/collective-requests')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ productName: 'Millet', requiredQuantity: 50, unit: 'kg', preferredPrice: 70 });
    assert.equal(coll.status, 201);

    const contrib = await request(app)
      .post(`/api/v1/collective-requests/${coll.body.data.id}/contributions`)
      .set('Authorization', `Bearer ${prodToken}`)
      .send({ offeredQuantity: 50, pricePerUnit: 70 });
    assert.equal(contrib.status, 201);

    const confirmContrib = await request(app)
      .patch(`/api/v1/contributions/${contrib.body.data.id}`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ status: 'confirmed' });
    assert.equal(confirmContrib.status, 200);

    const adminDash = await request(app).get('/api/v1/admin/dashboard').set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminDash.status, 200);

    const adminStatus = await request(app)
      .patch(`/api/v1/admin/users/${buyer._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isSuspended: false });
    assert.equal(adminStatus.status, 200);
  });

  it('authenticates Socket.IO connections and delivers enquiry.created only to the target producer room', async () => {
    const [producer, buyer] = await User.create([
      {
        supabaseUserId: 'sock-prod',
        name: 'Sock Producer',
        email: 'sockprod@sajhasupply.in',
        role: 'producer',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'sock-buyer',
        name: 'Sock Buyer',
        email: 'sockbuyer@sajhasupply.in',
        role: 'buyer',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
    ]);

    const prodToken = await signSupabaseTestJwt({ sub: producer.supabaseUserId, email: producer.email, emailVerified: true });
    const buyerToken = await signSupabaseTestJwt({ sub: buyer.supabaseUserId, email: buyer.email, emailVerified: true });

    const product = await Product.create({
      name: 'Socket Mangoes',
      category: 'Fruits',
      price: 150,
      wholesalePrice: 120,
      availableStock: 100,
      supplierUserId: producer._id,
      supplierId: producer._id.toString(),
    });

    const server = http.createServer(app);
    const io = initSocket(server);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const url = `http://127.0.0.1:${port}`;

    try {
      // Unauthenticated socket should be rejected
      const unauthErr = await new Promise((resolve) => {
        const s = ioClient(url, { transports: ['websocket'] });
        s.on('connect_error', (err) => {
          s.disconnect();
          resolve(err.message);
        });
      });
      assert.ok(unauthErr);

      const prodSocket = ioClient(url, { auth: { token: prodToken }, transports: ['websocket'] });
      const buyerSocket = ioClient(url, { auth: { token: buyerToken }, transports: ['websocket'] });

      await Promise.all([
        new Promise((r) => prodSocket.on('connect', r)),
        new Promise((r) => buyerSocket.on('connect', r)),
      ]);

      let buyerReceivedEnquiry = false;
      buyerSocket.on('enquiry.created', () => {
        buyerReceivedEnquiry = true;
      });

      const receivedPromise = new Promise((resolve) => {
        prodSocket.on('enquiry.created', resolve);
      });

      const enqRes = await request(app)
        .post('/api/v1/enquiries')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ productId: product._id.toString(), requestedQuantity: 10 });
      assert.equal(enqRes.status, 201);

      const eventPayload = await receivedPromise;
      assert.equal(eventPayload.productName, 'Socket Mangoes');
      assert.equal(buyerReceivedEnquiry, false);

      prodSocket.disconnect();
      buyerSocket.disconnect();
    } finally {
      io.close();
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

