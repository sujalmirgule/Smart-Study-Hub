/**
 * src/socket/index.js
 * Socket.io server setup with JWT authentication.
 */
const { Server }          = require('socket.io');
const { verifyAccessToken } = require('../utils/jwt');
const { roomHandlers }    = require('./roomHandlers');
const env                 = require('../config/env');

const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin:      env.CORS_ORIGIN,
      methods:     ['GET', 'POST'],
      credentials: true,
    },
  });

  // JWT middleware for Socket.io connections
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next(new Error('Authentication required'));

      const decoded      = verifyAccessToken(token);
      socket.data.userId = decoded.sub;
      socket.data.email  = decoded.email;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.id} (user: ${socket.data.userId})`);

    // Register room event handlers
    roomHandlers(io, socket);

    socket.on('disconnect', (reason) => {
      console.log(`[Socket] Disconnected: ${socket.id} — ${reason}`);
    });
  });

  return io;
};

module.exports = { initSocket };
