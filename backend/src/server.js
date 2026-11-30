import 'dotenv/config';
import http from 'node:http';
import app from './app.js';
import { connectDatabase } from './config/db.js';
import { expireOverdueGroupOrders } from './controllers/groupOrderController.js';
import { getSupabaseConfig } from './services/supabaseJwt.js';
import { initSocket } from './services/socketService.js';

const port = Number(process.env.PORT) || 5000;
const { url, issuer } = getSupabaseConfig();
console.log(`Supabase Auth verification configured for ${url} (issuer: ${issuer})`);

try {
  await connectDatabase();
} catch (err) {
  console.error('Fatal: Unable to connect to MongoDB on startup:', err.message);
  process.exit(1);
}

const server = http.createServer(app);
const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
initSocket(server, { corsOrigins });
server.listen(port, () => console.log(`SajhaSupply API + Socket.IO listening on port ${port}`));
server.requestTimeout = 30000;
server.headersTimeout = 35000;
server.keepAliveTimeout = 65000;

const expiryTimer = setInterval(() => {
  expireOverdueGroupOrders().catch((err) => {
    console.warn('Group order expiry sweep warning:', err.message);
  });
}, 60 * 1000);
expiryTimer.unref();

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    clearInterval(expiryTimer);
    const forceTimer = setTimeout(() => process.exit(1), 10000);
    forceTimer.unref();
    server.close(async () => {
      const mongoose = await import('mongoose');
      await mongoose.default.disconnect();
      clearTimeout(forceTimer);
      process.exit(0);
    });
    server.closeAllConnections?.();
  });
}
