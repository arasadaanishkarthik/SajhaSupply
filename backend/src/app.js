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
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { ensureUploadFolder, getUploadRoot } from './services/storageService.js';

const app = express();
const origins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || origins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
}));

app.use(express.json({ limit: '256kb' }));
ensureUploadFolder('products');
ensureUploadFolder('pod');
ensureUploadFolder('profiles');
ensureUploadFolder('verification-docs');
app.use('/uploads', express.static(getUploadRoot()));

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'SajhaSupply API is ready', data: { status: 'ok' } });
});

app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: process.env.NODE_ENV === 'test' ? 1000 : 100,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  authRoutes,
);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/group-orders', groupOrderRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/deliveries', deliveryRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
