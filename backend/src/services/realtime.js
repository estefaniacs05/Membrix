/**
 * Tiempo real con Socket.IO.
 * Cada usuario se une a la sala `user:<id>` y los dueños además a `tenant:<id>:admins`.
 */
const { Server } = require('socket.io');
const { verifyToken } = require('../middleware/auth');

let io = null;

function initRealtime(httpServer, corsOrigins) {
  io = new Server(httpServer, { cors: { origin: corsOrigins } });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const p = verifyToken(token);
      socket.data.user = { id: p.sub, tenantId: p.tid, role: p.role };
      next();
    } catch {
      next(new Error('No autorizado'));
    }
  });

  io.on('connection', (socket) => {
    const u = socket.data.user;
    socket.join(`user:${u.id}`);
    if (u.role === 'owner') socket.join(`tenant:${u.tenantId}:admins`);
  });

  return io;
}

function emitToUser(userId, event, payload) {
  if (io) io.to(`user:${userId}`).emit(event, payload);
}

function emitToAdmins(tenantId, event, payload) {
  if (io) io.to(`tenant:${tenantId}:admins`).emit(event, payload);
}

module.exports = { initRealtime, emitToUser, emitToAdmins };
