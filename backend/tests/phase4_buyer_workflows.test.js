import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Phase 4: Buyer Features (Search, Location Filters, Producer Details, Favourites, Enquiries & Order Completion)', () => {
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

  it('filters marketplace by category, location/district/mandal, minQty, and fetches producer details', async () => {
    const producer = await User.create({
      supabaseUserId: 'p4-prod',
      name: 'Lakshmi Farms',
      email: 'p4prod@sajhasupply.in',
      role: 'producer',
      company: 'Lakshmi Organics',
      village: 'Manthani',
      district: 'Peddapalli',
      state: 'Telangana',
      profileCompleted: true,
      accountStatus: 'active',
      verificationStatus: 'verified',
      isEmailVerified: true,
    });

    await Product.create([
      {
        name: 'Organic Turmeric',
        category: 'Spices',
        price: 180,
        wholesalePrice: 150,
        availableStock: 200,
        unit: 'kg',
        supplier: 'Lakshmi Organics',
        supplierUserId: producer._id,
        supplierId: producer._id.toString(),
        location: 'Manthani, Peddapalli',
        locationDetails: { village: 'Manthani', mandal: 'Manthani', district: 'Peddapalli', state: 'Telangana' },
      },
      {
        name: 'Red Chilli',
        category: 'Spices',
        price: 220,
        wholesalePrice: 190,
        availableStock: 15,
        unit: 'kg',
        supplier: 'Lakshmi Organics',
        supplierUserId: producer._id,
        supplierId: producer._id.toString(),
        location: 'Warangal',
        locationDetails: { village: 'Hanamkonda', mandal: 'Hanamkonda', district: 'Warangal', state: 'Telangana' },
      },
    ]);

    const byDistrict = await request(app).get('/api/products?district=Peddapalli&minQty=100');
    assert.equal(byDistrict.status, 200);
    assert.equal(byDistrict.body.data.length, 1);
    assert.equal(byDistrict.body.data[0].name, 'Organic Turmeric');

    const prodDetail = await request(app).get(`/api/products/suppliers/${producer._id}`);
    assert.equal(prodDetail.status, 200);
    assert.equal(prodDetail.body.data.producer.name, 'Lakshmi Organics');
    assert.equal(prodDetail.body.data.products.length, 2);
  });

  it('supports buyer favourites and full enquiry-to-completed-order tracking', async () => {
    const [producer, buyer] = await User.create([
      {
        supabaseUserId: 'p4-prod-2',
        name: 'Raju',
        email: 'p4prod2@sajhasupply.in',
        role: 'producer',
        company: 'Raju Dairy',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p4-buyer-2',
        name: 'Anitha Buyer',
        email: 'p4buyer2@sajhasupply.in',
        role: 'buyer',
        businessProfile: { buyerType: 'wholesaler', shopName: 'Anitha Traders' },
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
    ]);

    const prodToken = await signSupabaseTestJwt({ sub: producer.supabaseUserId, email: producer.email, emailVerified: true });
    const buyerToken = await signSupabaseTestJwt({ sub: buyer.supabaseUserId, email: buyer.email, emailVerified: true });

    const product = await Product.create({
      name: 'Pure Cow Ghee',
      category: 'Dairy',
      price: 650,
      wholesalePrice: 580,
      minimumOrderQuantity: 5,
      availableStock: 50,
      unit: 'litre',
      supplier: 'Raju Dairy',
      supplierUserId: producer._id,
      supplierId: producer._id.toString(),
    });

    // Favourites: add product & producer, list, then remove product
    const favProd = await request(app)
      .post('/api/favourites')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ targetType: 'product', targetId: product._id.toString() });
    assert.equal(favProd.status, 201);

    const favProducer = await request(app)
      .post('/api/favourites')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ targetType: 'producer', targetId: producer._id.toString() });
    assert.equal(favProducer.status, 201);

    const listFavs = await request(app).get('/api/favourites').set('Authorization', `Bearer ${buyerToken}`);
    assert.equal(listFavs.status, 200);
    assert.equal(listFavs.body.data.length, 2);

    const delFav = await request(app)
      .delete(`/api/favourites/product/${product._id}`)
      .set('Authorization', `Bearer ${buyerToken}`);
    assert.equal(delFav.status, 200);

    // Enquiry -> Producer accepts -> Buyer confirms -> Producer delivers -> Buyer completes
    const enqRes = await request(app)
      .post('/api/enquiries')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ productId: product._id.toString(), requestedQuantity: 10, message: 'Pack in 1L jars' });
    assert.equal(enqRes.status, 201);
    const enquiryId = enqRes.body.data.id;

    const sentRes = await request(app).get('/api/enquiries/sent').set('Authorization', `Bearer ${buyerToken}`);
    assert.equal(sentRes.status, 200);
    assert.equal(sentRes.body.data.length, 1);

    await request(app)
      .patch(`/api/enquiries/${enquiryId}/respond`)
      .set('Authorization', `Bearer ${prodToken}`)
      .send({ action: 'accept' });

    const confirmRes = await request(app)
      .post(`/api/enquiries/${enquiryId}/confirm`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({});
    assert.equal(confirmRes.status, 201);
    const orderId = confirmRes.body.data.order.id;

    await request(app)
      .post(`/api/orders/${orderId}/supplier-action`)
      .set('Authorization', `Bearer ${prodToken}`)
      .send({ status: 'preparing' });
    await request(app)
      .post(`/api/orders/${orderId}/supplier-action`)
      .set('Authorization', `Bearer ${prodToken}`)
      .send({ status: 'ready_for_pickup' });
    await request(app)
      .post(`/api/orders/${orderId}/supplier-action`)
      .set('Authorization', `Bearer ${prodToken}`)
      .send({ status: 'delivered' });

    const completeRes = await request(app)
      .post(`/api/orders/${orderId}/complete`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ feedback: 'Great quality ghee!' });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.data.status, 'completed');
  });
});

