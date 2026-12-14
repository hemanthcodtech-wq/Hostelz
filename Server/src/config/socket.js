import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import env from './env.js';
import logger from '../utils/logger.js';
import User from '../models/User.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import Stay from '../models/Stay.js';

let io = null;

export function initSocket(httpServer) {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');
      if (!token) {
        return next(new Error('AUTHENTICATION_REQUIRED'));
      }
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
      const user = await User.findById(payload.sub).select('roles status fullName');
      if (!user || user.status !== 'ACTIVE') {
        return next(new Error('ACCOUNT_INACTIVE'));
      }
      socket.user = {
        id: user._id.toString(),
        roles: user.roles,
        fullName: user.fullName,
      };
      next();
    } catch (err) {
      next(new Error('INVALID_SOCKET_TOKEN'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);

    // Auto-join authorized organization, property, and active stay rooms
    try {
      const memberships = await OrganizationMembership.find({
        user: userId,
        status: 'ACTIVE',
      }).lean();

      for (const m of memberships) {
        if (m.organization) socket.join(`org:${m.organization.toString()}`);
        for (const propId of m.properties || []) {
          socket.join(`property:${propId.toString()}`);
        }
      }

      const activeStays = await Stay.find({
        user: userId,
        status: 'ACTIVE',
      })
        .select('property')
        .lean();

      for (const stay of activeStays) {
        if (stay.property) {
          socket.join(`property:${stay.property.toString()}`);
          socket.join(`resident-property:${stay.property.toString()}`);
        }
      }

      if (socket.user.roles.some((r) => r.startsWith('PLATFORM_') || r === 'SUPER_ADMIN')) {
        socket.join('admin:platform');
      }
    } catch (err) {
      logger.warn('Socket room hydration failed', { userId, error: err.message });
    }

    // Explicitly restrict room subscription requests
    socket.on('join:property-inventory', (propertyId) => {
      if (typeof propertyId === 'string' && /^[a-f\d]{24}$/i.test(propertyId)) {
        socket.join(`inventory:${propertyId}`);
      }
    });

    socket.on('disconnect', () => {
      logger.debug('Socket disconnected', { userId });
    });
  });

  return io;
}

export function getIO() {
  return io;
}

export function emitToUser(userId, event, payload) {
  if (io && userId) io.to(`user:${userId.toString()}`).emit(event, payload);
}

export function emitToOrganization(orgId, event, payload) {
  if (io && orgId) io.to(`org:${orgId.toString()}`).emit(event, payload);
}

export function emitToProperty(propertyId, event, payload) {
  if (io && propertyId) io.to(`property:${propertyId.toString()}`).emit(event, payload);
}

export function emitToInventory(propertyId, event, payload) {
  if (io && propertyId) io.to(`inventory:${propertyId.toString()}`).emit(event, payload);
}

export function emitToResidentProperty(propertyId, event, payload) {
  if (io && propertyId) io.to(`resident-property:${propertyId.toString()}`).emit(event, payload);
}

export function emitToAdmin(event, payload) {
  if (io) io.to('admin:platform').emit(event, payload);
}
