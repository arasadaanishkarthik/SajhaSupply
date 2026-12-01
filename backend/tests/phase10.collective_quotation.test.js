import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Delivery from '../src/models/Delivery.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

async function createVerifiedUser({ sub, name, email, role, village = 'Rampur' }) {
  const token = await signSupabaseTestJwt({ sub, email, emailVerified: true });
  const username = `u_${sub.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`.slice(0, 22);
  const registration =
    role === 'supplier'
      ? {
          username,
          name,
          phone: '9876543210',
          companyName: 'AgriPro Foods',
          supplierType: 'Wholesale Trader',
          businessAddress: 'Lucknow Mandi',
          village,
          district: 'Sitapur',
          state: 'Uttar Pradesh',
          pinCode: '261001',
        }
      : {
          username,
          name,
          phone: '9876543211',
          shopName: `${name} Kirana`,
          shopType: 'Kirana',
          village,
          district: 'Sitapur',
          state: 'Uttar Pradesh',
          pinCode: '261001',
        };
  const res = await request(app)
    .post(`/api/auth/register/${role}`)
    .set('Authorization', `Bearer ${token}`)
    .send(registration);
  assert.ok([200, 201].includes(res.status), res.body?.message);
  if (role === 'supplier') {
    await User.updateOne({ _id: res.body.data.user.id }, { $set: { verificationStatus: 'verified', accountStatus: 'active' } });
  }
  return { user: res.body.data.user, token };
}

describe('Phase 10: End-to-End Collective Purchasing, Quotation & Approval Workflow', () => {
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

  it('runs producer listing -> cart -> collective pooling -> producer quotation -> shopkeeper approval -> individual orders & delivery', async () => {
    const producer = await createVerifiedUser({ sub: 'prod-10', name: 'Raju Mills', email: 'prod10@test.com', role: 'supplier' });
    const shopA = await createVerifiedUser({ sub: 'skA-10', name: 'ShopA', email: 'ska10@test.com', role: 'shopkeeper', village: 'Rampur' });
    const shopB = await createVerifiedUser({ sub: 'skB-10', name: 'ShopB', email: 'skb10@test.com', role: 'shopkeeper', village: 'Shivpur' });

    // 1. Producer creates product with deadline, delivery availability, and bulk tiers
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${producer.token}`)
      .send({
        name: 'Sona Masoori Rice',
        description: 'Aged premium rice',
        category: 'Rice & Grains',
        price: 55,
        wholesalePrice: 48,
        availableStock: 300,
        minimumOrderQuantity: 100,
        orderDeadline: new Date(Date.now() + 5 * 86400000).toISOString(),
        deliveryAvailable: true,
        bulkTiers: [
          { minQty: 20, price: 52, label: 'Tier 1' },
          { minQty: 50, price: 48, label: 'Tier 2' },
          { minQty: 100, price: 44, label: 'Tier 3' },
        ],
      });
    assert.equal(prodRes.status, 201);
    const product = prodRes.body.data;

    // 2. Shopkeepers browse & add to cart
    const browseRes = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${shopA.token}`);
    assert.equal(browseRes.status, 200);
    assert.ok(browseRes.body.data.some((p) => p.id === product.id));

    const cartRes = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${shopA.token}`)
      .send({ productId: product.id, quantity: 40 });
    assert.equal(cartRes.status, 200);
    assert.equal(cartRes.body.data.items.length, 1);

    // 3. Shopkeeper A creates collective order (40 units); Shopkeeper B joins (60 units) -> target 100 reached
    const createPoolRes = await request(app)
      .post('/api/group-orders')
      .set('Authorization', `Bearer ${shopA.token}`)
      .send({
        productId: product.id,
        title: 'Rampur Rice Pool',
        targetQty: 100,
        initialQty: 40,
        deadline: new Date(Date.now() + 4 * 86400000).toISOString(),
        deliveryMode: 'collection_point',
      });
    assert.equal(createPoolRes.status, 201);
    const group = createPoolRes.body.data;

    const joinRes = await request(app)
      .post(`/api/group-orders/${group.id}/join`)
      .set('Authorization', `Bearer ${shopB.token}`)
      .send({ quantity: 60 });
    assert.equal(joinRes.status, 200);
    assert.equal(joinRes.body.data.currentQty, 100);
    assert.equal(joinRes.body.data.status, 'target_achieved');

    // 4. Producer submits final quotation (₹44/unit, confirmedStock 300)
    const quoteRes = await request(app)
      .post(`/api/group-orders/${group.id}/quote`)
      .set('Authorization', `Bearer ${producer.token}`)
      .send({ finalPrice: 44, confirmedStock: 300, note: 'Fresh lot confirmed' });
    assert.equal(quoteRes.status, 200);
    assert.equal(quoteRes.body.data.status, 'quoted');
    assert.equal(quoteRes.body.data.participants.length, 2);

    // 5. Shopkeeper A and B approve their quotations -> individual orders created with pending payment & shared delivery
    const approveA = await request(app)
      .post(`/api/group-orders/${group.id}/respond-quote`)
      .set('Authorization', `Bearer ${shopA.token}`)
      .send({ decision: 'approve' });
    assert.equal(approveA.status, 200);
    assert.equal(approveA.body.data.order.paymentStatus, 'pending');
    assert.equal(approveA.body.data.order.items[0].quantity, 40);
    assert.equal(approveA.body.data.order.items[0].unitPrice, 44);

    // Duplicate approval by Shopkeeper A must be rejected
    const dupA = await request(app)
      .post(`/api/group-orders/${group.id}/respond-quote`)
      .set('Authorization', `Bearer ${shopA.token}`)
      .send({ decision: 'approve' });
    assert.equal(dupA.status, 404);

    const approveB = await request(app)
      .post(`/api/group-orders/${group.id}/respond-quote`)
      .set('Authorization', `Bearer ${shopB.token}`)
      .send({ decision: 'approve' });
    assert.equal(approveB.status, 200);
    assert.equal(approveB.body.data.group.status, 'confirmed');

    // Stock deducted by 40 + 60 = 100 -> 200 left
    const freshProduct = await Product.findById(product.id);
    assert.equal(freshProduct.availableStock, 200);

    // Shared delivery created for the collective lot
    const delivery = await Delivery.findOne({ groupOrderId: group.id });
    assert.ok(delivery);
    assert.equal(delivery.orderIds.length, 2);
    assert.equal(delivery.totalUnits, 100);
  });
});
