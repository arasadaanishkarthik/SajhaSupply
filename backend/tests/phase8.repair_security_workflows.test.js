import crypto from 'node:crypto';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Notification from '../src/models/Notification.js';
import { setPasswordAuthForTest } from '../src/controllers/authController.js';
import { setPaymentGatewayForTest } from '../src/controllers/paymentController.js';
import { expireOverdueGroupOrders } from '../src/controllers/groupOrderController.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Phase 8: Security, Username Login, Language Persistence, MOQ, Expiry, Disputes, Payments & Admin Reports', () => {
  before(async () => {
    await startTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    process.env.NODE_ENV = 'test';
    process.env.ENABLE_DEMO_ACCOUNTS = 'true';
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    setPasswordAuthForTest(null);
    setPaymentGatewayForTest(null);
  });

  after(async () => {
    setPasswordAuthForTest(null);
    setPaymentGatewayForTest(null);
    await stopTestDb();
  });

  it('supports username availability check, sync/update uniqueness, and non-enumerating username login', async () => {
    const tokenA = await signSupabaseTestJwt({
      sub: 'user-a',
      email: 'usera@example.com',
      emailVerified: true,
      userMetadata: { username: 'kirana_rama' },
    });

    const checkFree = await request(app).get('/api/auth/check-username?username=kirana_rama');
    assert.equal(checkFree.status, 200);
    assert.equal(checkFree.body.data.available, true);

    const completeA = await request(app)
      .post('/api/auth/complete-profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        role: 'shopkeeper',
        name: 'Rama Store <script>alert(1)</script>',
        phone: '9876543210',
        shopName: 'Rama Kirana',
        shopType: 'Kirana / General Store',
        address: '10 Main Market',
        village: 'Rampur',
        district: 'Sitapur',
        state: 'Uttar Pradesh',
        pinCode: '261001',
        preferredLanguage: 'te',
      });
    assert.equal(completeA.status, 200);
    assert.equal(completeA.body.data.user.username, 'kirana_rama');
    assert.equal(completeA.body.data.user.preferredLanguage, 'te');

    const checkTaken = await request(app).get('/api/auth/check-username?username=kirana_rama');
    assert.equal(checkTaken.body.data.available, false);

    // Language and username updates via PATCH /api/auth/profile
    const updLang = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ preferredLanguage: 'hi', username: 'rama_mart_01' });
    assert.equal(updLang.status, 200);
    assert.equal(updLang.body.data.preferredLanguage, 'hi');
    assert.equal(updLang.body.data.username, 'rama_mart_01');

    // Non-enumerating username login
    setPasswordAuthForTest(async (email, password) => {
      if (email === 'usera@example.com' && password === 'Correct#123') {
        return { access_token: tokenA, refresh_token: 'rt-1', expires_in: 3600 };
      }
      return null;
    });

    const missingUserRes = await request(app)
      .post('/api/auth/username-login')
      .send({ username: 'nonexistent_user', password: 'WrongPassword' });
    const wrongPassRes = await request(app)
      .post('/api/auth/username-login')
      .send({ username: 'rama_mart_01', password: 'WrongPassword' });
    assert.equal(missingUserRes.status, 401);
    assert.equal(wrongPassRes.status, 401);
    assert.equal(missingUserRes.body.message, wrongPassRes.body.message);

    const okLogin = await request(app)
      .post('/api/auth/username-login')
      .send({ username: 'rama_mart_01', password: 'Correct#123' });
    assert.equal(okLogin.status, 200);
    assert.equal(okLogin.body.data.session.access_token, tokenA);
  });

  it('uses Supabase sessions for username logins on Supabase-linked demo profiles', async () => {
    const token = await signSupabaseTestJwt({
      sub: 'demo-supabase-shopkeeper',
      email: 'shopkeeper@sajhasupply.demo',
      emailVerified: true,
    });
    await User.create({
      supabaseUserId: 'demo-supabase-shopkeeper',
      name: 'Demo Shopkeeper',
      email: 'shopkeeper@sajhasupply.demo',
      username: 'shopkeeper_demo',
      passwordHash: await bcrypt.hash('demo123', 10),
      role: 'shopkeeper',
      accountStatus: 'active',
      verificationStatus: 'verified',
      isEmailVerified: true,
      isDemo: true,
    });
    setPasswordAuthForTest(async (email, password) => {
      assert.equal(email, 'shopkeeper@sajhasupply.demo');
      assert.equal(password, 'demo123');
      return { access_token: token, refresh_token: 'refresh-demo', expires_in: 3600 };
    });

    const response = await request(app)
      .post('/api/auth/username-login')
      .send({ username: 'shopkeeper_demo', password: 'demo123', role: 'shopkeeper' });
    assert.equal(response.status, 200);
    assert.equal(response.body.data.session.access_token, token);
    assert.equal(response.body.data.token, undefined);
  });

  it('enforces MOQ on checkout, restores partial-fulfill stock, escapes invoice HTML, and guards KYC uploads', async () => {
    const admin = await User.create({
      supabaseUserId: 'adm-8',
      name: 'Admin 8',
      email: 'adm8@example.com',
      role: 'admin',
      profileCompleted: true,
      accountStatus: 'active',
      verificationStatus: 'verified',
      isEmailVerified: true,
    });
    const adminToken = await signSupabaseTestJwt({ sub: 'adm-8', email: 'adm8@example.com', emailVerified: true });

    const supToken = await signSupabaseTestJwt({ sub: 'sup-8', email: 'sup8@example.com', emailVerified: true });
    await request(app).post('/api/auth/register/supplier').set('Authorization', `Bearer ${supToken}`).send({
      username: 'trusted_dist',
      name: 'Trusted Distributor',
      phone: '9876543210',
      companyName: 'Agro Co',
      supplierType: 'Wholesale Trader',
      businessAddress: 'Main Market Road',
      village: 'Lucknow',
      district: 'Lucknow',
      state: 'Uttar Pradesh',
      pinCode: '226001',
    });
    const supDoc = await User.findOneAndUpdate(
      { supabaseUserId: 'sup-8' },
      { $set: { verificationStatus: 'verified', accountStatus: 'active' } },
      { new: true },
    );

    // Reject spoofed PNG magic bytes
    const spoofed = await request(app)
      .post('/api/products/upload-image')
      .set('Authorization', `Bearer ${supToken}`)
      .attach('image', Buffer.from('NOT_A_REAL_PNG'), 'evil.png');
    assert.equal(spoofed.status, 400);

    // Reject wholesalePrice > price
    const badPrice = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${supToken}`)
      .send({ name: 'Bad Rice', category: 'Rice & Grains', price: 100, wholesalePrice: 120, availableStock: 50 });
    assert.equal(badPrice.status, 400);

    const prod = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${supToken}`)
      .send({
        name: 'Sugar 5kg',
        category: 'Rice & Grains',
        price: 250,
        wholesalePrice: 210,
        minimumOrderQuantity: 5,
        availableStock: 20,
      });
    assert.equal(prod.status, 201);
    const productId = prod.body.data.id;

    // Upload KYC doc and verify access controls on /uploads/verification-docs/:filename
    const pdfRes = await request(app)
      .post('/api/auth/onboarding-upload')
      .set('Authorization', `Bearer ${supToken}`)
      .field('kind', 'verification_doc')
      .attach('file', Buffer.from('%PDF-1.4 sample', 'utf8'), 'kyc.pdf');
    assert.equal(pdfRes.status, 201);
    const docUrl = pdfRes.body.data.url;

    const skToken = await signSupabaseTestJwt({ sub: 'sk-8', email: 'sk8@example.com', emailVerified: true });
    await request(app).post('/api/auth/register/shopkeeper').set('Authorization', `Bearer ${skToken}`).send({
      username: 'safe_buyer',
      name: 'Buyer <img src=x onerror=alert(1)>',
      phone: '9876543210',
      shopName: 'Safe Store',
      shopType: 'Kirana',
      village: 'Rampur',
      district: 'Sitapur',
      state: 'Uttar Pradesh',
      pinCode: '261001',
    });

    const anonDoc = await request(app).get(docUrl);
    assert.equal(anonDoc.status, 401);
    const otherUserDoc = await request(app).get(docUrl).set('Authorization', `Bearer ${skToken}`);
    assert.equal(otherUserDoc.status, 403);
    const adminDoc = await request(app).get(docUrl).set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminDoc.status, 200);
    assert.ok(supDoc);

    // CORS forbidden check
    const corsDenied = await request(app).get('/api/health').set('Origin', 'https://evil-origin.example');
    assert.equal(corsDenied.status, 403);

    // Below MOQ checkout blocked
    await request(app).post('/api/cart/items').set('Authorization', `Bearer ${skToken}`).send({ productId, quantity: 2 });
    const blockedCheckout = await request(app).post('/api/orders/checkout').set('Authorization', `Bearer ${skToken}`).send({});
    assert.equal(blockedCheckout.status, 409);
    assert.equal(blockedCheckout.body.code, 'MOQ_NOT_MET');

    // Update to MOQ = 5 -> checkout passes & reserves 5 (remaining stock = 15)
    const cartState = await request(app).get('/api/cart').set('Authorization', `Bearer ${skToken}`);
    const itemId = cartState.body.data.items[0].itemId;
    await request(app).patch(`/api/cart/items/${itemId}`).set('Authorization', `Bearer ${skToken}`).send({ quantity: 5 });

    const okCheckout = await request(app).post('/api/orders/checkout').set('Authorization', `Bearer ${skToken}`).send({});
    assert.equal(okCheckout.status, 201);
    const orderId = okCheckout.body.data.orders[0]._id;
    assert.equal((await Product.findById(productId)).availableStock, 15);

    // Partial fulfillment of 3 restores 2 units -> stock becomes 17, subtotal updates cleanly
    const partial = await request(app)
      .post(`/api/orders/${orderId}/supplier-action`)
      .set('Authorization', `Bearer ${supToken}`)
      .send({ status: 'partially_fulfilled', fulfilledQuantities: { [productId]: 3 } });
    assert.equal(partial.status, 200);
    assert.equal((await Product.findById(productId)).availableStock, 17);
    assert.equal(partial.body.data.subtotalAmount, 3 * 210);

    // HTML invoice escapes injected script tags
    const invHtml = await request(app).get(`/api/orders/${orderId}/invoice?format=html`).set('Authorization', `Bearer ${skToken}`);
    assert.equal(invHtml.status, 200);
    assert.doesNotMatch(invHtml.text, /<img src=x onerror=/);
    assert.match(invHtml.text, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.ok(admin);
  });

  it('expires overdue group orders, creates disputes with notifications, enforces real payment config, and returns admin reports/villages/audit logs', async () => {
    await User.create({
      supabaseUserId: 'adm-9',
      name: 'Admin 9',
      email: 'adm9@example.com',
      role: 'admin',
      profileCompleted: true,
      accountStatus: 'active',
      verificationStatus: 'verified',
      isEmailVerified: true,
    });
    const adminToken = await signSupabaseTestJwt({ sub: 'adm-9', email: 'adm9@example.com', emailVerified: true });

    const supToken = await signSupabaseTestJwt({ sub: 'sup-9', email: 'sup9@example.com', emailVerified: true });
    await request(app).post('/api/auth/register/supplier').set('Authorization', `Bearer ${supToken}`).send({
      username: 'supplier_nine',
      name: 'Sup Nine',
      phone: '9876543210',
      companyName: 'Nine Foods',
      supplierType: 'Wholesale Trader',
      businessAddress: 'Nine Foods Warehouse',
      village: 'Lucknow',
      district: 'Lucknow',
      state: 'Uttar Pradesh',
      pinCode: '226001',
    });
    await User.updateOne({ supabaseUserId: 'sup-9' }, { $set: { verificationStatus: 'verified', accountStatus: 'active' } });

    const prod = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${supToken}`)
      .send({ name: 'Mustard Oil', category: 'Cooking Oil', price: 150, wholesalePrice: 125, availableStock: 40 });
    const productId = prod.body.data.id;

    const skToken = await signSupabaseTestJwt({ sub: 'sk-9', email: 'sk9@example.com', emailVerified: true });
    const skSync = await request(app).post('/api/auth/register/shopkeeper').set('Authorization', `Bearer ${skToken}`).send({
      username: 'shop_nine',
      name: 'Shop Nine',
      phone: '9876543210',
      shopName: 'Nine Shop',
      shopType: 'Kirana',
      village: 'Rampur',
      district: 'Sitapur',
      state: 'Uttar Pradesh',
      pinCode: '261001',
    });

    // Create group order & simulate deadline expiry sweep
    const grp = await request(app)
      .post('/api/group-orders')
      .set('Authorization', `Bearer ${skToken}`)
      .send({
        productId,
        targetQty: 20,
        initialQty: 10,
        deadline: new Date(Date.now() + 60000).toISOString(),
      });
    assert.equal(grp.status, 201);
    const GroupOrder = (await import('../src/models/GroupOrder.js')).default;
    await GroupOrder.updateOne({ _id: grp.body.data.id }, { $set: { deadline: new Date(Date.now() - 5000) } });
    const swept = await expireOverdueGroupOrders();
    assert.equal(swept, 1);

    // Order checkout + Payment gateway check (503 when unconfigured, verified HMAC when configured)
    await request(app).post('/api/cart/items').set('Authorization', `Bearer ${skToken}`).send({ productId, quantity: 4 });
    const chk = await request(app).post('/api/orders/checkout').set('Authorization', `Bearer ${skToken}`).send({});
    assert.equal(chk.status, 201);
    const orderId = chk.body.data.orders[0]._id;

    const uncfg = await request(app).get('/api/payments/config').set('Authorization', `Bearer ${skToken}`);
    assert.equal(uncfg.body.data.configured, false);
    const blockedPay = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${skToken}`)
      .send({ orderId });
    assert.equal(blockedPay.status, 503);
    assert.equal(blockedPay.body.code, 'PAYMENT_GATEWAY_NOT_CONFIGURED');

    process.env.RAZORPAY_KEY_ID = 'rzp_test_123';
    process.env.RAZORPAY_KEY_SECRET = 'secret_test_xyz';
    setPaymentGatewayForTest(async () => ({ id: 'order_rzp_mock_1' }));

    const initPay = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${skToken}`)
      .send({ orderId });
    assert.equal(initPay.status, 201);

    const sig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update('order_rzp_mock_1|pay_rzp_1')
      .digest('hex');

    const badSig = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${skToken}`)
      .send({ gatewayOrderId: 'order_rzp_mock_1', gatewayPaymentId: 'pay_rzp_1', signature: 'tampered' });
    assert.equal(badSig.status, 400);

    const okPay = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${skToken}`)
      .send({ gatewayOrderId: 'order_rzp_mock_1', gatewayPaymentId: 'pay_rzp_1', signature: sig });
    assert.equal(okPay.status, 200);
    assert.equal(okPay.body.data.status, 'paid');

    // Disputes via /api/disputes
    const disp = await request(app)
      .post('/api/disputes')
      .set('Authorization', `Bearer ${skToken}`)
      .send({ subject: 'Leaking tin', description: 'One oil tin leaked during transit', orderId });
    assert.equal(disp.status, 201);

    const resolveDisp = await request(app)
      .patch(`/api/admin/disputes/${disp.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved', resolutionNote: 'Replacement approved' });
    assert.equal(resolveDisp.status, 200);
    assert.ok(await Notification.exists({ userId: skSync.body.data.user.id, type: 'dispute_resolved' }));

    // Persistent Admin Village Hub, Reports & Audit Logs
    const vRes = await request(app)
      .post('/api/admin/villages')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Rampur', district: 'Sitapur', state: 'Uttar Pradesh', activeShopkeepers: 12 });
    assert.equal(vRes.status, 201);

    const reports = await request(app).get('/api/admin/reports').set('Authorization', `Bearer ${adminToken}`);
    assert.equal(reports.status, 200);
    assert.ok(Array.isArray(reports.body.data.monthlyActivity));
    assert.ok(reports.body.data.villageMetrics.length >= 1);

    const logs = await request(app).get('/api/admin/audit-logs').set('Authorization', `Bearer ${adminToken}`);
    assert.equal(logs.status, 200);
    assert.ok(logs.body.data.length >= 3);
  });
});
