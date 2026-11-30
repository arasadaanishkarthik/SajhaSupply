import { Server } from 'socket.io';
import { verifySupabaseToken } from './supabaseJwt.js';
import { resolveMongoUserFromClaims } from '../middleware/auth.js';
import { normalizeRole } from '../config/permissions.js';

let ioInstance = null;

export function initSocket(httpServer, { corsOrigins = [] } = {}) {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigins.length ? corsOrigins : true,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const authToken = socket.handshake.auth?.token
        || socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');
      if (!authToken) {
        return next(new Error('Authentication required'));
      }
      const claims = await verifySupabaseToken(authToken);
      const resolved = await resolveMongoUserFromClaims(claims);
      if (resolved.error || !resolved.user) {
        return next(new Error(resolved.error || 'Authentication failed'));
      }
      socket.data.user = resolved.user;
      socket.data.canonicalRole = normalizeRole(resolved.user.role);
      return next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    const userId = user._id.toString();
    const canonicalRole = socket.data.canonicalRole;

    // Server-controlled private rooms; clients cannot join arbitrary user rooms.
    socket.join(`user:${userId}`);
    if (canonicalRole) {
      socket.join(`role:${canonicalRole}`);
    }
    socket.join('marketplace');
  });

  ioInstance = io;
  return io;
}

export function getSocketIo() {
  return ioInstance;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitToUsers(userIds, event, payload) {
  if (!ioInstance || !Array.isArray(userIds)) return;
  const unique = new Set(userIds.filter(Boolean).map((id) => String(id)));
  for (const id of unique) {
    ioInstance.to(`user:${id}`).emit(event, payload);
  }
}

export function emitMarketplace(event, payload) {
  if (!ioInstance) return;
  ioInstance.to('marketplace').emit(event, payload);
}

