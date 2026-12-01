import path from 'node:path';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import groupOrderRoutes from './routes/groupOrderRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import deliveryRoutes from './routes/deliveryRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import disputeRoutes from './routes/disputeRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import supportTicketRoutes from './routes/supportTicketRoutes.js';
import enquiryRoutes from './routes/enquiryRoutes.js';
import collectiveRoutes from './routes/collectiveRoutes.js';
import favouriteRoutes from './routes/favouriteRoutes.js';
import superAdminRoutes from './routes/superAdminRoutes.js';
import userRoutes from './routes/userRoutes.js';
import { updateContribution } from './controllers/collectiveController.js';
import { PERMISSIONS } from './config/permissions.js';
import { requireCompletedProfile } from './middleware/auth.js';
import { authorize } from './middleware/roles.js';
import { getProtectedVerificationDoc } from './controllers/authController.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { ensureUploadFolder, getUploadRoot } from './services/storageService.js';
import { asyncHandler } from './utils/asyncHandler.js';

const app = express();
app.set('trust proxy', 1);

const origins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(cors({
  origin(origin, callback) {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    if (origins.includes(origin)) return callback(null, true);
    // Allow any localhost / 127.0.0.1 / 10.0.2.2 origin regardless of port
    if (/^https?:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    const err = new Error('Origin is not allowed by CORS');
    err.status = 403;
    return callback(err);
  },
  credentials: true,
}));

app.use(express.json({
  limit: '256kb',
  verify: (req, res, buf) => {
    req.rawBody = buf.toString('utf8');
  },
}));

ensureUploadFolder('products');
ensureUploadFolder('pod');
ensureUploadFolder('profiles');
ensureUploadFolder('verification-docs');

// Protected sensitive onboarding KYC documents (owner or admin only)
app.get('/uploads/verification-docs/:filename', requireAuth, asyncHandler(getProtectedVerificationDoc));

// Static media for public product images, avatars, and proof-of-delivery photos
const uploadRoot = getUploadRoot();
const staticOpts = {
  setHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  },
};
app.use('/uploads/products', express.static(path.join(uploadRoot, 'products'), staticOpts));
app.use('/uploads/profiles', express.static(path.join(uploadRoot, 'profiles'), staticOpts));
app.use('/uploads/pod', express.static(path.join(uploadRoot, 'pod'), staticOpts));

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'SajhaSupply API is ready', data: { status: 'ok' } });
});

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: process.env.NODE_ENV === 'test' ? 5000 : 600,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 1000 : 100,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/auth', authLimiter, authRoutes);
function mountApiRoutes(prefix) {
  app.use(`${prefix}/products`, productRoutes);
  app.use(`${prefix}/users`, userRoutes);
  app.use(`${prefix}/cart`, cartRoutes);
  app.use(`${prefix}/group-orders`, groupOrderRoutes);
  app.use(`${prefix}/orders`, orderRoutes);
  app.use(`${prefix}/deliveries`, deliveryRoutes);
  app.use(`${prefix}/notifications`, notificationRoutes);
  app.use(`${prefix}/disputes`, disputeRoutes);
  app.use(`${prefix}/payments`, paymentRoutes);
  app.use(`${prefix}/categories`, categoryRoutes);
  app.use(`${prefix}/reports`, reportRoutes);
  app.use(`${prefix}/support-tickets`, supportTicketRoutes);
  app.use(`${prefix}/enquiries`, enquiryRoutes);
  app.use(`${prefix}/collective-requests`, collectiveRoutes);
  app.patch(
    `${prefix}/contributions/:id`,
    requireAuth,
    requireCompletedProfile,
    authorize(PERMISSIONS.COLLECTIVE_MANAGE),
    asyncHandler(updateContribution),
  );
  app.use(`${prefix}/favourites`, favouriteRoutes);
  app.use(`${prefix}/super-admin`, superAdminRoutes);
  app.use(`${prefix}/admin`, adminRoutes);
}

mountApiRoutes('/api');
mountApiRoutes('/api/v1');
app.use('/api/v1/auth', authLimiter, authRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
