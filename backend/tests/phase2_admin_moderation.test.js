import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Notification from '../src/models/Notification.js';
import AuditLog from '../src/models/AuditLog.js';
import { clearTestDb, signSupabaseTestJwt, startTestDb, stopTestDb } from './helpers/testDb.js';

describe('Phase 2: Admin & Moderator Workflows (Categories, Review, Reports, Tickets & Escalation)', () => {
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

  async function createTestActors() {
    const [admin, moderator, producer, buyer] = await User.create([
      {
        supabaseUserId: 'p2-admin',
        name: 'Admin User',
        email: 'p2admin@sajhasupply.in',
        role: 'admin',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p2-mod',
        name: 'Moderator User',
        email: 'p2mod@sajhasupply.in',
        role: 'moderator',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p2-producer',
        name: 'Producer User',
        email: 'p2producer@sajhasupply.in',
        role: 'producer',
        profileCompleted: true,
        accountStatus: 'pending',
        verificationStatus: 'pending',
        isEmailVerified: true,
      },
      {
        supabaseUserId: 'p2-buyer',
        name: 'Buyer User',
        email: 'p2buyer@sajhasupply.in',
        role: 'buyer',
        profileCompleted: true,
        accountStatus: 'active',
        verificationStatus: 'verified',
        isEmailVerified: true,
      },
    ]);

    return {
      admin,
      moderator,
      producer,
      buyer,
      adminToken: await signSupabaseTestJwt({ sub: admin.supabaseUserId, email: admin.email, emailVerified: true }),
      modToken: await signSupabaseTestJwt({ sub: moderator.supabaseUserId, email: moderator.email, emailVerified: true }),
      producerToken: await signSupabaseTestJwt({ sub: producer.supabaseUserId, email: producer.email, emailVerified: true }),
      buyerToken: await signSupabaseTestJwt({ sub: buyer.supabaseUserId, email: buyer.email, emailVerified: true }),
    };
  }

  it('supports Admin category CRUD, blocks Moderator from category mutation, and records audit logs', async () => {
    const { adminToken, modToken } = await createTestActors();

    const modBlocked = await request(app)
      .post('/api/admin/categories')
      .set('Authorization', `Bearer ${modToken}`)
      .send({ name: 'Vegetables' });
    assert.equal(modBlocked.status, 403);

    const created = await request(app)
      .post('/api/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Fresh Vegetables', description: 'Farm-fresh produce', unitOptions: ['kg', 'quintal'] });
    assert.equal(created.status, 201);
    const catId = created.body.data.id;

    const publicList = await request(app).get('/api/categories');
    assert.equal(publicList.status, 200);
    assert.equal(publicList.body.data.length, 1);
    assert.equal(publicList.body.data[0].slug, 'fresh-vegetables');

    const updated = await request(app)
      .patch(`/api/admin/categories/${catId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.isActive, false);

    const audit = await AuditLog.findOne({ action: 'CATEGORY_CREATED', targetId: catId }).lean();
    assert.ok(audit);
  });

  it('runs producer verification and listing review (request changes -> approve) with notifications & audit logs', async () => {
    const { adminToken, modToken, producer } = await createTestActors();

    // Admin requests changes on producer verification, then approves
    const reqChangesUser = await request(app)
      .patch(`/api/admin/users/${producer._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'changes_requested', verificationNote: 'Please upload clear farm ID.' });
    assert.equal(reqChangesUser.status, 200);
    assert.equal(reqChangesUser.body.data.verificationStatus, 'changes_requested');

    const approveUser = await request(app)
      .patch(`/api/admin/users/${producer._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'verified' });
    assert.equal(approveUser.status, 200);
    assert.equal(approveUser.body.data.accountStatus, 'active');

    // Product review by Moderator: pending_review -> changes_requested -> approved
    const product = await Product.create({
      name: 'Organic Tomatoes',
      category: 'Vegetables',
      price: 40,
      wholesalePrice: 32,
      availableStock: 200,
      moderationStatus: 'pending_review',
      supplierUserId: producer._id,
      supplierId: producer._id.toString(),
    });

    const modChanges = await request(app)
      .patch(`/api/admin/products/${product._id}/moderate`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ moderationStatus: 'changes_requested', moderationNote: 'Add harvest date in description.' });
    assert.equal(modChanges.status, 200);
    assert.equal(modChanges.body.data.moderationStatus, 'changes_requested');
    assert.equal(modChanges.body.data.isAvailable, false);

    // Public marketplace should hide changes_requested product
    const marketWhilePending = await request(app).get('/api/products');
    assert.equal(marketWhilePending.status, 200);
    assert.equal(marketWhilePending.body.data.length, 0);

    const modApprove = await request(app)
      .patch(`/api/admin/products/${product._id}/moderate`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ moderationStatus: 'approved', moderationNote: 'Looks good!' });
    assert.equal(modApprove.status, 200);
    assert.equal(modApprove.body.data.isAvailable, true);

    const marketAfterApprove = await request(app).get('/api/products');
    assert.equal(marketAfterApprove.status, 200);
    assert.equal(marketAfterApprove.body.data.length, 1);

    const producerNotifs = await Notification.find({ userId: producer._id, type: 'product_moderation' }).lean();
    assert.equal(producerNotifs.length, 2);

    const modAudit = await AuditLog.findOne({ action: 'PRODUCT_MODERATED', targetId: product._id.toString() }).lean();
    assert.ok(modAudit);
    assert.equal(modAudit.actorCanonicalRole, 'moderator');
  });

  it('handles reported listings/users, support tickets, and moderator escalation to admin', async () => {
    const { admin, adminToken, modToken, producer, producerToken, buyerToken } = await createTestActors();

    const product = await Product.create({
      name: 'Suspicious Listing',
      category: 'Grains',
      price: 100,
      wholesalePrice: 90,
      availableStock: 50,
      supplierUserId: producer._id,
      supplierId: producer._id.toString(),
    });

    // Buyer reports listing
    const reportRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        reportType: 'listing',
        targetId: product._id.toString(),
        reason: 'Misleading weight unit',
        description: 'Says 50kg but image shows 10kg bag',
        priority: 'high',
      });
    assert.equal(reportRes.status, 201);
    const reportId = reportRes.body.data.id;

    // Moderator reviews and escalates report to Admin
    const reviewRes = await request(app)
      .patch(`/api/admin/moderation/reports/${reportId}`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ status: 'in_review', internalNote: 'Verified mismatch in photo.' });
    assert.equal(reviewRes.status, 200);
    assert.equal(reviewRes.body.data.internalNotes.length, 1);

    const escalateRes = await request(app)
      .post(`/api/admin/moderation/reports/${reportId}/escalate`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ escalationReason: 'Repeat offender needs account review' });
    assert.equal(escalateRes.status, 200);
    assert.equal(escalateRes.body.data.status, 'escalated');
    assert.equal(escalateRes.body.data.escalatedToAdmin, true);

    // Producer creates support ticket; Moderator replies & escalates
    const ticketRes = await request(app)
      .post('/api/support-tickets')
      .set('Authorization', `Bearer ${producerToken}`)
      .send({
        subject: 'Payout delay',
        category: 'payment',
        description: 'Order payout not received after 48 hours',
        priority: 'high',
      });
    assert.equal(ticketRes.status, 201);
    const ticketId = ticketRes.body.data.id;

    const replyRes = await request(app)
      .post(`/api/support-tickets/${ticketId}/reply`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ message: 'Checking with finance team.' });
    assert.equal(replyRes.status, 200);
    assert.equal(replyRes.body.data.status, 'in_progress');

    const escTicketRes = await request(app)
      .post(`/api/admin/support-tickets/${ticketId}/escalate`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ escalationReason: 'Requires admin payment reconciliation' });
    assert.equal(escTicketRes.status, 200);
    assert.equal(escTicketRes.body.data.status, 'escalated');

    const adminEscalations = await Notification.find({ userId: admin._id, type: 'case_escalated' }).lean();
    assert.equal(adminEscalations.length, 2);

    // Admin can monitor enquiries endpoint; Moderator cannot
    const adminEnquiries = await request(app).get('/api/admin/enquiries').set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminEnquiries.status, 200);
    const modEnquiries = await request(app).get('/api/admin/enquiries').set('Authorization', `Bearer ${modToken}`);
    assert.equal(modEnquiries.status, 403);
  });
});

