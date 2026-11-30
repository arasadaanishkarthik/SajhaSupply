import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import PlatformSettings from '../src/models/PlatformSettings.js';
import Notification from '../src/models/Notification.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Phase 3: Producer Features (Listing Policy, Availability, Enquiries, Orders & Collective Selling)', () => {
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

  async function setupActors() {
    const [admin, producerA, producerB, buyer] = await User.create([
      {
        supabaseUserId: 'p3-admin',
        name: 'Admin',
        email: 'p3admin@sajhasupply.in',
        role: 'admin',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p3-prod-a',
        name: 'Farmer A',
        email: 'proda@sajhasupply.in',
        role: 'producer',
        company: 'Green Valley Farms',
        village: 'Kothapalli',
        district: 'Karimnagar',
        state: 'Telangana',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p3-prod-b',
        name: 'Farmer B',
        email: 'prodb@sajhasupply.in',
        role: 'producer',
        company: 'Sunrise Growers',
        village: 'Jagtial',
        district: 'Jagtial',
        state: 'Telangana',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p3-buyer',
        name: 'Buyer Kirana',
        email: 'p3buyer@sajhasupply.in',
        role: 'buyer',
        shopName: 'Sri Sai Mart',
        village: 'Karimnagar',
        district: 'Karimnagar',
        state: 'Telangana',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
    ]);

    return {
      admin,
      producerA,
      producerB,
      buyer,
      adminToken: await signSupabaseTestJwt({ sub: admin.supabaseUserId, email: admin.email, emailVerified: true }),
      prodAToken: await signSupabaseTestJwt({ sub: producerA.supabaseUserId, email: producerA.email, emailVerified: true }),
      prodBToken: await signSupabaseTestJwt({ sub: producerB.supabaseUserId, email: producerB.email, emailVerified: true }),
      buyerToken: await signSupabaseTestJwt({ sub: buyer.supabaseUserId, email: buyer.email, emailVerified: true }),
    };
  }

  it('routes new product through review when moderation policy is enabled and supports availability updates', async () => {
    const { adminToken, prodAToken } = await setupActors();
    await PlatformSettings.create({ key: 'global', requireProductModeration: true });

    const createRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${prodAToken}`)
      .send({
        name: 'Desi Tomatoes',
        category: 'Vegetables',
        price: 45,
        wholesalePrice: 35,
        minimumOrderQuantity: 10,
        availableStock: 100,
        unit: 'kg',
        location: 'Kothapalli, Karimnagar',
        locationDetails: {
          village: 'Kothapalli',
          mandal: 'Karimnagar Rural',
          district: 'Karimnagar',
          state: 'Telangana',
          coordinates: { type: 'Point', coordinates: [79.1288, 18.4386] },
        },
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.moderationStatus, 'pending_review');
    assert.equal(createRes.body.data.isAvailable, false);
    const productId = createRes.body.data.id;

    // Approve via Admin
    const approveRes = await request(app)
      .patch(`/api/admin/products/${productId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ moderationStatus: 'approved' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.isAvailable, true);

    // Producer updates availability
    const availRes = await request(app)
      .patch(`/api/products/${productId}/availability`)
      .set('Authorization', `Bearer ${prodAToken}`)
      .send({ availableStock: 0, availabilityStatus: 'out_of_stock' });
    assert.equal(availRes.status, 200);
    assert.equal(availRes.body.data.availabilityStatus, 'out_of_stock');
    assert.equal(availRes.body.data.isAvailable, false);
  });

  it('completes end-to-end enquiry negotiation, order confirmation with stock reservation, and producer fulfilment', async () => {
    const { prodAToken, buyerToken, producerA } = await setupActors();

    const product = await Product.create({
      name: 'Sona Masoori Rice',
      category: 'Grains',
      price: 60,
      wholesalePrice: 52,
      minimumOrderQuantity: 10,
      availableStock: 100,
      unit: 'kg',
      supplier: 'Green Valley Farms',
      supplierUserId: producerA._id,
      supplierId: producerA._id.toString(),
    });

    // Buyer sends enquiry
    const enqRes = await request(app)
      .post('/api/enquiries')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        productId: product._id.toString(),
        requestedQuantity: 25,
        proposedPrice: 48,
        message: 'Need weekly supply',
      });
    assert.equal(enqRes.status, 201);
    const enquiryId = enqRes.body.data.id;

    // Producer sees received enquiry and proposes revised terms
    const recvRes = await request(app)
      .get('/api/enquiries/received')
      .set('Authorization', `Bearer ${prodAToken}`);
    assert.equal(recvRes.status, 200);
    assert.equal(recvRes.body.data.length, 1);

    const reviseRes = await request(app)
      .patch(`/api/enquiries/${enquiryId}/respond`)
      .set('Authorization', `Bearer ${prodAToken}`)
      .send({ action: 'revise', revisedPrice: 50, revisedQuantity: 30, note: 'Best price for 30 kg' });
    assert.equal(reviseRes.status, 200);
    assert.equal(reviseRes.body.data.status, 'revised');

    // Buyer confirms terms -> creates Order and decrements stock atomically (100 - 30 = 70)
    const confirmRes = await request(app)
      .post(`/api/enquiries/${enquiryId}/confirm`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ deliveryMode: 'individual' });
    assert.equal(confirmRes.status, 201);
    assert.equal(confirmRes.body.data.enquiry.status, 'confirmed');
    assert.equal(confirmRes.body.data.order.status, 'confirmed');
    assert.equal(confirmRes.body.data.order.totalAmount, 1500);

    const updatedProduct = await Product.findById(product._id).lean();
    assert.equal(updatedProduct.availableStock, 70);

    const orderId = confirmRes.body.data.order.id;

    // Producer updates fulfilment status: confirmed -> preparing -> ready_for_pickup -> delivered -> completed
    for (const nextStatus of ['preparing', 'ready_for_pickup', 'delivered', 'completed']) {
      const stepRes = await request(app)
        .post(`/api/orders/${orderId}/supplier-action`)
        .set('Authorization', `Bearer ${prodAToken}`)
        .send({ status: nextStatus });
      assert.equal(stepRes.status, 200);
      assert.equal(stepRes.body.data.status, nextStatus);
    }
  });

  it('supports buyer collective requirements and multi-producer collective selling contributions', async () => {
    const { prodAToken, prodBToken, buyerToken, producerA, buyer } = await setupActors();

    const reqRes = await request(app)
      .post('/api/collective-requests')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        productName: 'Fresh Tomatoes',
        requiredQuantity: 100,
        unit: 'kg',
        preferredPrice: 32,
      });
    assert.equal(reqRes.status, 201);
    const requestId = reqRes.body.data.id;

    const contribA = await request(app)
      .post(`/api/collective-requests/${requestId}/contributions`)
      .set('Authorization', `Bearer ${prodAToken}`)
      .send({ offeredQuantity: 40, pricePerUnit: 32, note: 'Grade A' });
    assert.equal(contribA.status, 201);

    const contribB = await request(app)
      .post(`/api/collective-requests/${requestId}/contributions`)
      .set('Authorization', `Bearer ${prodBToken}`)
      .send({ offeredQuantity: 60, pricePerUnit: 31 });
    assert.equal(contribB.status, 201);

    // Buyer confirms both contributions -> target_reached (40 + 60 = 100)
    const confA = await request(app)
      .patch(`/api/collective-requests/contributions/${contribA.body.data.id}`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ status: 'confirmed' });
    assert.equal(confA.status, 200);

    const confB = await request(app)
      .patch(`/api/collective-requests/contributions/${contribB.body.data.id}`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ status: 'confirmed' });
    assert.equal(confB.status, 200);

    const detailRes = await request(app).get(`/api/collective-requests/${requestId}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.confirmedQuantity, 100);
    assert.equal(detailRes.body.data.status, 'target_reached');
    assert.equal(detailRes.body.data.contributions.length, 2);

    // Producer A updates fulfilment status on their contribution
    const fulfilRes = await request(app)
      .patch(`/api/collective-requests/contributions/${contribA.body.data.id}`)
      .set('Authorization', `Bearer ${prodAToken}`)
      .send({ status: 'ready_for_pickup' });
    assert.equal(fulfilRes.status, 200);
    assert.equal(fulfilRes.body.data.status, 'ready_for_pickup');

    const targetNotifs = await Notification.find({ userId: { $in: [buyer._id, producerA._id] }, type: 'collective_target_reached' }).lean();
    assert.equal(targetNotifs.length, 2);
  });
});

