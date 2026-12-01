import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Cart from '../models/Cart.js';
import GroupOrder from '../models/GroupOrder.js';
import GroupParticipant from '../models/GroupParticipant.js';
import Order from '../models/Order.js';
import Invoice from '../models/Invoice.js';
import Delivery from '../models/Delivery.js';
import Notification from '../models/Notification.js';
import Dispute from '../models/Dispute.js';
import AuditLog from '../models/AuditLog.js';
import VillageHub from '../models/VillageHub.js';
import Review from '../models/Review.js';
import PaymentTransaction from '../models/PaymentTransaction.js';
import { products as catalogSeed } from '../../../src/data/products.js';
import { isDemoModeEnabled } from '../utils/demoConfig.js';

export const DEMO_USERS_SEED = [
  {
    name: 'Ramesh Kumar Yadav',
    email: 'shopkeeper@sajhasupply.demo',
    username: 'shopkeeper_demo',
    passwordEnv: 'DEMO_SHOPKEEPER_PASSWORD',
    fallbackPassword: 'demo123',
    phone: '+91 98765 11001',
    village: 'Rampur',
    district: 'Sitapur',
    state: 'Uttar Pradesh',
    shopName: 'Yadav General Store',
    shopType: 'General Store',
    role: 'shopkeeper',
    isEmailVerified: true,
    verificationStatus: 'verified',
    isDemo: true,
    demoRestricted: true,
  },
  {
    name: 'Priya Nair',
    email: 'supplier@sajhasupply.demo',
    username: 'supplier_demo',
    passwordEnv: 'DEMO_SUPPLIER_PASSWORD',
    fallbackPassword: 'demo123',
    phone: '+91 94321 56789',
    village: 'Lucknow Hub',
    district: 'Lucknow',
    state: 'Uttar Pradesh',
    company: 'ITC Foods Demo Division',
    location: 'Lucknow, Uttar Pradesh',
    supplierDescription: 'Demo wholesale distributor supplying FMCG essentials across rural clusters.',
    minOrderValue: 2000,
    deliveryDays: 3,
    role: 'supplier',
    isEmailVerified: true,
    verificationStatus: 'verified',
    isDemo: true,
    demoRestricted: true,
  },
  {
    name: 'Sunil Verma',
    email: 'delivery@sajhasupply.demo',
    username: 'delivery_demo',
    passwordEnv: 'DEMO_DELIVERY_PASSWORD',
    fallbackPassword: 'demo123',
    phone: '+91 97654 33001',
    village: 'Sitapur Cluster',
    district: 'Sitapur',
    state: 'Uttar Pradesh',
    vehicleType: 'Tempo (1.5 Ton)',
    vehicleNumber: 'UP32 AK 1234',
    licenseNumber: 'UP-32-20200012345',
    role: 'delivery',
    isEmailVerified: true,
    verificationStatus: 'verified',
    completedDeliveries: 42,
    rating: 4.8,
    isDemo: true,
    demoRestricted: true,
  },
  {
    name: 'Admin Anish',
    email: 'admin@sajhasupply.demo',
    username: 'admin_demo',
    passwordEnv: 'DEMO_ADMIN_PASSWORD',
    fallbackPassword: 'admin123',
    phone: '+91 99000 00001',
    village: 'Central Ops',
    district: 'Lucknow',
    state: 'Uttar Pradesh',
    role: 'admin',
    isEmailVerified: true,
    verificationStatus: 'verified',
    isDemo: true,
    demoRestricted: true,
  },
  {
    name: 'Meera Devi',
    email: 'moderator@sajhasupply.demo',
    username: 'moderator_demo',
    passwordEnv: 'DEMO_MODERATOR_PASSWORD',
    fallbackPassword: 'demo123',
    phone: '+91 99000 00002',
    village: 'Central Ops',
    district: 'Lucknow',
    state: 'Uttar Pradesh',
    role: 'moderator',
    isEmailVerified: true,
    verificationStatus: 'verified',
    isDemo: true,
    demoRestricted: true,
  },
  {
    name: 'Vikram Rao',
    email: 'superadmin@sajhasupply.demo',
    username: 'superadmin_demo',
    passwordEnv: 'DEMO_SUPER_ADMIN_PASSWORD',
    fallbackPassword: 'admin123',
    phone: '+91 99000 00000',
    village: 'Central Ops',
    district: 'Lucknow',
    state: 'Uttar Pradesh',
    role: 'super_admin',
    isEmailVerified: true,
    verificationStatus: 'verified',
    isDemo: true,
    demoRestricted: true,
  },
];

export async function seedDemoData() {
  if (!isDemoModeEnabled()) {
    throw new Error('Demo seeding is disabled. Set ENABLE_DEMO_ACCOUNTS=true in a non-production environment.');
  }

  const userByRole = {};
  for (const spec of DEMO_USERS_SEED) {
    const rawPassword = process.env[spec.passwordEnv] || spec.fallbackPassword;
    const passwordHash = await bcrypt.hash(rawPassword, 12);
    const defaultSupabaseDemoSub = `demo-supabase-${spec.role}`;

    const existing = await User.findOne({ email: spec.email });
    if (existing) {
      if (!existing.isDemo) {
        throw new Error(`Refusing to overwrite non-demo account for ${spec.email}`);
      }
      Object.assign(existing, {
        supabaseUserId: existing.supabaseUserId || defaultSupabaseDemoSub,
        authProvider: 'supabase',
        name: spec.name,
        username: spec.username,
        passwordHash,
        phone: spec.phone,
        village: spec.village,
        district: spec.district,
        state: spec.state,
        shopName: spec.shopName || '',
        shopType: spec.shopType || 'General Store',
        company: spec.company || '',
        location: spec.location || '',
        supplierDescription: spec.supplierDescription || '',
        minOrderValue: spec.minOrderValue || 0,
        deliveryDays: spec.deliveryDays || 3,
        vehicleType: spec.vehicleType || '',
        vehicleNumber: spec.vehicleNumber || '',
        licenseNumber: spec.licenseNumber || '',
        role: spec.role,
        accountStatus: 'active',
        isEmailVerified: true,
        verificationStatus: 'verified',
        isSuspended: false,
        isDemo: true,
        demoRestricted: true,
      });
      await existing.save();
      userByRole[spec.role] = existing;
    } else {
      userByRole[spec.role] = await User.create({
        supabaseUserId: defaultSupabaseDemoSub,
        authProvider: 'supabase',
        name: spec.name,
        email: spec.email,
        username: spec.username,
        passwordHash,
        phone: spec.phone,
        village: spec.village,
        district: spec.district,
        state: spec.state,
        shopName: spec.shopName || '',
        shopType: spec.shopType || 'General Store',
        company: spec.company || '',
        location: spec.location || '',
        supplierDescription: spec.supplierDescription || '',
        minOrderValue: spec.minOrderValue || 0,
        deliveryDays: spec.deliveryDays || 3,
        vehicleType: spec.vehicleType || '',
        vehicleNumber: spec.vehicleNumber || '',
        licenseNumber: spec.licenseNumber || '',
        role: spec.role,
        accountStatus: 'active',
        isEmailVerified: true,
        verificationStatus: 'verified',
        completedDeliveries: spec.completedDeliveries || 0,
        rating: spec.rating || 4.5,
        isDemo: true,
        demoRestricted: true,
      });
    }
  }

  const demoSupplier = userByRole.supplier;
  const demoShopkeeper = userByRole.shopkeeper;
  const demoDelivery = userByRole.delivery;

  const demoProducts = [];
  for (const item of catalogSeed.slice(0, 8)) {
    const legacyId = `demo-${item.id}`;
    const tiers = [
      { minQty: Math.max(10, Math.round(item.minBulkQty * 0.5)), price: Math.round((item.unitPrice + item.bulkPrice) / 2), label: 'Bronze' },
      { minQty: item.minBulkQty, price: item.bulkPrice, label: 'Silver' },
      { minQty: item.minBulkQty * 2, price: Math.max(1, item.bulkPrice - Math.max(2, Math.round(item.bulkPrice * 0.05))), label: 'Gold' },
    ];
    const doc = await Product.findOneAndUpdate(
      { legacyId },
      {
        $set: {
          legacyId,
          name: item.name,
          description: item.description,
          category: item.category,
          categoryId: item.categoryId,
          variant: item.variant,
          image: item.image,
          images: item.image ? [item.image] : [],
          price: item.unitPrice,
          wholesalePrice: item.bulkPrice,
          minimumOrderQuantity: item.minBulkQty,
          bulkTiers: tiers,
          availableStock: item.stock,
          lowStockThreshold: 100,
          supplier: demoSupplier.company || demoSupplier.name,
          supplierId: demoSupplier._id.toString(),
          supplierUserId: demoSupplier._id,
          location: demoSupplier.location || 'Lucknow, Uttar Pradesh',
          serviceVillages: ['Rampur', 'Shivpur', 'Anandpur', 'Sitapur'],
          unit: item.unit,
          rating: item.rating,
          reviews: item.reviews,
          tags: [...(item.tags || []), 'demo'],
          isDemo: true,
          isAvailable: true,
          moderationStatus: 'active',
        },
      },
      { upsert: true, new: true },
    );
    demoProducts.push(doc);
  }

  if (demoShopkeeper && demoProducts.length >= 2) {
    await Cart.findOneAndUpdate(
      { userId: demoShopkeeper._id },
      {
        $set: {
          userId: demoShopkeeper._id,
          items: [
            { productId: demoProducts[0]._id, quantity: 10 },
            { productId: demoProducts[1]._id, quantity: 5 },
          ],
        },
      },
      { upsert: true },
    );
  }

  // Seed repeatable demo group orders, orders, invoices, deliveries, and notifications
  const existingGroups = await GroupOrder.countDocuments({ isDemo: true });
  if (existingGroups === 0 && demoProducts.length >= 3) {
    const futureDeadline = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const activeGroup = await GroupOrder.create({
      title: `${demoProducts[0].name} Rampur Demo Pool`,
      description: 'Active collective procurement pool for Rampur & nearby villages.',
      productId: demoProducts[0]._id,
      productName: demoProducts[0].name,
      productVariant: demoProducts[0].variant,
      productImage: demoProducts[0].image,
      unit: demoProducts[0].unit,
      supplierId: demoSupplier._id.toString(),
      supplierUserId: demoSupplier._id,
      supplierName: demoSupplier.company,
      createdBy: demoShopkeeper._id,
      village: 'Rampur',
      district: 'Sitapur',
      state: 'Uttar Pradesh',
      deliveryMode: 'collection_point',
      collectionPointAddress: 'Rampur Panchayat Hub',
      targetQty: 200,
      currentQty: 120,
      unitPrice: demoProducts[0].price,
      bulkPrice: demoProducts[0].wholesalePrice,
      savingsPerUnit: demoProducts[0].price - demoProducts[0].wholesalePrice,
      minThresholds: demoProducts[0].bulkTiers.map((t) => ({ qty: t.minQty, price: t.price, label: t.label })),
      deadline: futureDeadline,
      status: 'active',
      statusHistory: [{ status: 'active', note: 'Demo collective pool opened', updatedBy: demoShopkeeper._id }],
      isDemo: true,
    });

    await GroupParticipant.create({
      groupOrderId: activeGroup._id,
      userId: demoShopkeeper._id,
      shopkeeperName: demoShopkeeper.name,
      shopName: demoShopkeeper.shopName,
      village: demoShopkeeper.village,
      district: demoShopkeeper.district,
      quantity: 120,
      status: 'joined',
      isDemo: true,
    });

    const completedGroup = await GroupOrder.create({
      title: `${demoProducts[1].name} Completed Demo Pool`,
      description: 'Completed collective pool demonstrating confirmed bulk pricing and delivery.',
      productId: demoProducts[1]._id,
      productName: demoProducts[1].name,
      productVariant: demoProducts[1].variant,
      productImage: demoProducts[1].image,
      unit: demoProducts[1].unit,
      supplierId: demoSupplier._id.toString(),
      supplierUserId: demoSupplier._id,
      supplierName: demoSupplier.company,
      createdBy: demoShopkeeper._id,
      village: 'Rampur',
      district: 'Sitapur',
      state: 'Uttar Pradesh',
      deliveryMode: 'collection_point',
      collectionPointAddress: 'Rampur Panchayat Hub',
      targetQty: 100,
      currentQty: 100,
      unitPrice: demoProducts[1].price,
      bulkPrice: demoProducts[1].wholesalePrice,
      lockedBulkPrice: demoProducts[1].wholesalePrice,
      savingsPerUnit: demoProducts[1].price - demoProducts[1].wholesalePrice,
      minThresholds: demoProducts[1].bulkTiers.map((t) => ({ qty: t.minQty, price: t.price, label: t.label })),
      deadline: futureDeadline,
      status: 'delivered',
      statusHistory: [
        { status: 'confirmed', note: 'Supplier confirmed bulk rate', updatedBy: demoSupplier._id },
        { status: 'delivered', note: 'Delivered to Rampur hub', updatedBy: demoDelivery._id },
      ],
      isDemo: true,
    });

    const demoOrderNumber = 'ORD-DEMO-1001';
    const demoInvoiceNo = 'INV-DEMO-1001';
    const subtotal = demoProducts[1].wholesalePrice * 100;
    const savings = (demoProducts[1].price - demoProducts[1].wholesalePrice) * 100;

    const deliveredOrder = await Order.create({
      orderNumber: demoOrderNumber,
      orderType: 'collective',
      shopkeeperId: demoShopkeeper._id,
      shopkeeperName: demoShopkeeper.name,
      shopName: demoShopkeeper.shopName,
      village: demoShopkeeper.village,
      district: demoShopkeeper.district,
      state: demoShopkeeper.state,
      deliveryAddress: 'Rampur Panchayat Hub',
      supplierId: demoSupplier._id.toString(),
      supplierUserId: demoSupplier._id,
      supplierName: demoSupplier.company,
      groupOrderId: completedGroup._id,
      items: [{
        productId: demoProducts[1]._id,
        productName: demoProducts[1].name,
        productVariant: demoProducts[1].variant,
        unit: demoProducts[1].unit,
        quantity: 100,
        fulfilledQuantity: 100,
        retailUnitPrice: demoProducts[1].price,
        unitPrice: demoProducts[1].wholesalePrice,
        lineTotal: subtotal,
        savings,
      }],
      subtotalAmount: subtotal,
      deliveryCharge: 0,
      totalAmount: subtotal,
      totalSavings: savings,
      deliveryMode: 'collection_point',
      status: 'delivered',
      paymentStatus: 'demo',
      invoiceNo: demoInvoiceNo,
      statusHistory: [{ status: 'delivered', note: 'Demo order delivered', updatedBy: demoDelivery._id }],
      isDemo: true,
    });

    const invoice = await Invoice.create({
      invoiceNo: demoInvoiceNo,
      orderId: deliveredOrder._id,
      shopkeeperId: demoShopkeeper._id,
      supplierUserId: demoSupplier._id,
      orderType: 'collective',
      buyerDetails: {
        name: demoShopkeeper.name,
        shopName: demoShopkeeper.shopName,
        village: demoShopkeeper.village,
        district: demoShopkeeper.district,
        state: demoShopkeeper.state,
        phone: demoShopkeeper.phone,
        email: demoShopkeeper.email,
      },
      sellerDetails: {
        name: demoSupplier.name,
        company: demoSupplier.company,
        location: demoSupplier.location,
        phone: demoSupplier.phone,
        email: demoSupplier.email,
      },
      items: deliveredOrder.items,
      subtotalAmount: subtotal,
      deliveryCharge: 0,
      totalAmount: subtotal,
      totalSavings: savings,
      isDemo: true,
    });

    const activeOrder = await Order.create({
      orderNumber: 'ORD-DEMO-1002',
      orderType: 'individual',
      shopkeeperId: demoShopkeeper._id,
      shopkeeperName: demoShopkeeper.name,
      shopName: demoShopkeeper.shopName,
      village: demoShopkeeper.village,
      district: demoShopkeeper.district,
      state: demoShopkeeper.state,
      deliveryAddress: 'Yadav General Store, Rampur',
      supplierId: demoSupplier._id.toString(),
      supplierUserId: demoSupplier._id,
      supplierName: demoSupplier.company,
      items: [{
        productId: demoProducts[2]._id,
        productName: demoProducts[2].name,
        productVariant: demoProducts[2].variant,
        unit: demoProducts[2].unit,
        quantity: 25,
        fulfilledQuantity: 25,
        retailUnitPrice: demoProducts[2].price,
        unitPrice: demoProducts[2].price,
        lineTotal: demoProducts[2].price * 25,
        savings: 0,
      }],
      subtotalAmount: demoProducts[2].price * 25,
      deliveryCharge: 80,
      totalAmount: demoProducts[2].price * 25 + 80,
      totalSavings: 0,
      deliveryMode: 'individual',
      status: 'accepted',
      paymentStatus: 'demo',
      invoiceNo: 'INV-DEMO-1002',
      statusHistory: [{ status: 'accepted', note: 'Ready for delivery pickup', updatedBy: demoSupplier._id }],
      isDemo: true,
    });

    await Invoice.create({
      invoiceNo: 'INV-DEMO-1002',
      orderId: activeOrder._id,
      shopkeeperId: demoShopkeeper._id,
      supplierUserId: demoSupplier._id,
      orderType: 'individual',
      buyerDetails: { name: demoShopkeeper.name, shopName: demoShopkeeper.shopName, village: demoShopkeeper.village, email: demoShopkeeper.email },
      sellerDetails: { name: demoSupplier.name, company: demoSupplier.company, location: demoSupplier.location, email: demoSupplier.email },
      items: activeOrder.items,
      subtotalAmount: activeOrder.subtotalAmount,
      deliveryCharge: 80,
      totalAmount: activeOrder.totalAmount,
      totalSavings: 0,
      isDemo: true,
    });

    const assignedDelivery = await Delivery.create({
      taskCode: 'DEL-DEMO-1002',
      orderId: activeOrder._id,
      orderIds: [activeOrder._id],
      deliveryMode: 'individual',
      deliveryPartnerId: demoDelivery._id,
      partnerName: demoDelivery.name,
      vehicle: `${demoDelivery.vehicleType} – ${demoDelivery.vehicleNumber}`,
      supplierUserId: demoSupplier._id,
      shopkeeperId: demoShopkeeper._id,
      productSummary: `${demoProducts[2].name} x25`,
      totalUnits: 25,
      pickupLocation: demoSupplier.location,
      pickupAddress: 'ITC Foods Demo Hub, Lucknow',
      dropLocation: 'Rampur (Yadav General Store)',
      dropAddress: 'Main Bazaar, Rampur, Sitapur',
      village: 'Rampur',
      status: 'assigned',
      assignedAt: new Date(),
      timeline: [{ status: 'assigned', label: 'Assigned to Sunil Verma', note: 'Ready for pickup' }],
      isDemo: true,
    });

    const completedDelivery = await Delivery.create({
      taskCode: 'DEL-DEMO-1001',
      orderId: deliveredOrder._id,
      orderIds: [deliveredOrder._id],
      groupOrderId: completedGroup._id,
      deliveryMode: 'collection_point',
      deliveryPartnerId: demoDelivery._id,
      partnerName: demoDelivery.name,
      vehicle: `${demoDelivery.vehicleType} – ${demoDelivery.vehicleNumber}`,
      supplierUserId: demoSupplier._id,
      shopkeeperId: demoShopkeeper._id,
      productSummary: `${demoProducts[1].name} x100`,
      totalUnits: 100,
      pickupLocation: demoSupplier.location,
      pickupAddress: 'ITC Foods Demo Hub, Lucknow',
      dropLocation: 'Rampur Common Collection Hub',
      dropAddress: 'Rampur Panchayat Hub',
      village: 'Rampur',
      status: 'delivered',
      assignedAt: new Date(Date.now() - 3 * 86400000),
      pickedUpAt: new Date(Date.now() - 2 * 86400000),
      deliveredAt: new Date(Date.now() - 1 * 86400000),
      proofOfDelivery: {
        recipientName: 'Ramesh Kumar Yadav',
        notes: 'Demo collective lot received intact',
        confirmedAt: new Date(Date.now() - 1 * 86400000),
      },
      timeline: [
        { status: 'assigned', label: 'Assigned', timestamp: new Date(Date.now() - 3 * 86400000) },
        { status: 'picked_up', label: 'Picked Up', timestamp: new Date(Date.now() - 2 * 86400000) },
        { status: 'delivered', label: 'Delivered', timestamp: new Date(Date.now() - 1 * 86400000) },
      ],
      isDemo: true,
    });

    deliveredOrder.invoiceId = invoice._id;
    deliveredOrder.deliveryId = completedDelivery._id;
    await deliveredOrder.save();

    activeOrder.deliveryId = assignedDelivery._id;
    await activeOrder.save();

    await Notification.insertMany([
      {
        userId: demoShopkeeper._id,
        type: 'group_progress',
        title: `Collective pool active: ${demoProducts[0].name}`,
        message: '120/200 units pooled in Rampur. Invite nearby shops to lock the wholesale tier.',
        metadata: { entityType: 'groupOrder', entityId: activeGroup._id.toString() },
        isDemo: true,
      },
      {
        userId: demoSupplier._id,
        type: 'new_order',
        title: 'Demo Order ORD-DEMO-1002 accepted',
        message: 'Assigned to delivery partner Sunil Verma for Rampur dispatch.',
        metadata: { entityType: 'order', entityId: activeOrder._id.toString() },
        isDemo: true,
      },
      {
        userId: demoDelivery._id,
        type: 'delivery_assigned',
        title: 'Assigned delivery DEL-DEMO-1002',
        message: 'Pickup 25 units from Lucknow Hub and deliver to Yadav General Store, Rampur.',
        metadata: { entityType: 'delivery', entityId: assignedDelivery._id.toString() },
        isDemo: true,
      },
    ]);
  }

  const demoVillages = [
    { name: 'Rampur', district: 'Sitapur', pinCode: '261001', activeShopkeepers: 18 },
    { name: 'Shivpur', district: 'Varanasi', pinCode: '221106', activeShopkeepers: 15 },
    { name: 'Anandpur', district: 'Lakhimpur', pinCode: '262701', activeShopkeepers: 26 },
    { name: 'Lakshmipur', district: 'Hardoi', pinCode: '241001', activeShopkeepers: 12 },
    { name: 'Devgaon', district: 'Barabanki', pinCode: '225001', activeShopkeepers: 17 },
  ];
  await VillageHub.bulkWrite(demoVillages.map((village) => ({
    updateOne: {
      filter: { name: village.name, district: village.district, isDemo: true },
      update: {
        $set: { ...village, state: 'Uttar Pradesh', collectionCenterAddress: `${village.name} Panchayat Hub`, isActive: true, isDemo: true },
        $setOnInsert: { createdBy: userByRole.admin._id },
      },
      upsert: true,
    },
  })), { ordered: true });

  if (demoProducts.length >= 3) {
    const [oilProduct, attaProduct, saltProduct] = demoProducts;
    const reviews = [
      { product: oilProduct, rating: 5, comment: 'Reliable stock and consistent quality for our weekly orders.' },
      { product: attaProduct, rating: 4, comment: 'Good wholesale value and careful packaging.' },
      { product: saltProduct, rating: 5, comment: 'Arrived on time at the Rampur collection point.' },
    ];
    for (const review of reviews) {
      const existingReview = await Review.findOne({
        productId: review.product._id,
        userId: demoShopkeeper._id,
      });
      if (existingReview && !existingReview.isDemo) continue;

      await Review.findOneAndUpdate(
        { productId: review.product._id, userId: demoShopkeeper._id, isDemo: true },
        {
          $set: {
            supplierUserId: demoSupplier._id,
            reviewerName: demoShopkeeper.name,
            rating: review.rating,
            comment: review.comment,
            isDemo: true,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
    }

    const deliveredOrder = await Order.findOne({ orderNumber: 'ORD-DEMO-1001', isDemo: true });
    const activeOrder = await Order.findOne({ orderNumber: 'ORD-DEMO-1002', isDemo: true });
    const demoOrders = [deliveredOrder, activeOrder].filter(Boolean);

    for (const order of demoOrders) {
      const isDelivered = order.orderNumber === 'ORD-DEMO-1001';
      await PaymentTransaction.findOneAndUpdate(
        { orderId: order._id, userId: demoShopkeeper._id, isDemo: true },
        {
          $set: {
            supplierUserId: demoSupplier._id,
            amount: order.totalAmount,
            currency: 'INR',
            status: isDelivered ? 'paid' : 'created',
            metadata: { demoReference: isDelivered ? 'PAY-DEMO-1001' : 'PAY-DEMO-1002' },
            isDemo: true,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
    }

    const disputeFixtures = [
      {
        order: activeOrder,
        subject: 'Delivery status follow-up',
        description: 'The order is assigned for delivery. Please confirm the estimated arrival at the Rampur shop.',
        status: 'open',
      },
      {
        order: deliveredOrder,
        subject: 'Invoice clarification',
        description: 'Please confirm the wholesale savings shown on the completed collective order invoice.',
        status: 'in_review',
      },
    ];
    for (const fixture of disputeFixtures) {
      if (!fixture.order) continue;
      await Dispute.findOneAndUpdate(
        { userId: demoShopkeeper._id, orderId: fixture.order._id, subject: fixture.subject, isDemo: true },
        {
          $set: {
            userName: demoShopkeeper.name,
            userRole: 'shopkeeper',
            description: fixture.description,
            status: fixture.status,
            isDemo: true,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
    }

    const auditFixtures = [
      { action: 'DEMO_ORDER_DELIVERED', targetType: 'order', targetId: deliveredOrder?._id },
      { action: 'DEMO_DELIVERY_ASSIGNED', targetType: 'order', targetId: activeOrder?._id },
    ].filter((fixture) => fixture.targetId);
    for (const fixture of auditFixtures) {
      await AuditLog.findOneAndUpdate(
        { action: fixture.action, targetType: fixture.targetType, targetId: fixture.targetId.toString(), isDemo: true },
        {
          $set: {
            actorId: userByRole.admin._id,
            actorName: userByRole.admin.name,
            actorRole: 'admin',
            details: { source: 'repeatable demo seed' },
            isDemo: true,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
    }
  }

  return { users: userByRole, products: demoProducts };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))) {
  connectDatabase()
    .then(() => seedDemoData())
    .then((result) => {
      console.log(`Demo seed complete: ${Object.keys(result.users).length} demo users, ${result.products.length} demo products.`);
    })
    .catch((err) => {
      console.error(`Demo seed failed: ${err.message}`);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}
