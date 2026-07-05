/**
 * src/server.js
 * HTTP + Socket.io server entry point.
 */
require('dotenv').config();

const http           = require('http');
const app            = require('./app');
const env            = require('./config/env');
const prisma         = require('./lib/prisma');
const { initSocket } = require('./socket');

const PORT = parseInt(env.PORT) || 5000;

const httpServer = http.createServer(app);
const io         = initSocket(httpServer);

// Make io accessible inside controllers (e.g., room delete → emit room-closed)
app.set('io', io);

const start = async () => {
  try {
    // Test DB connection
    await prisma.$connect();
    console.log('✅ PostgreSQL connected via Prisma');

    httpServer.listen(PORT, () => {
      console.log(`🚀 Smart Study Hub API running on http://localhost:${PORT}`);
      console.log(`   Environment: ${env.NODE_ENV}`);
      console.log(`   Socket.io:   enabled`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    await prisma.$disconnect();
    process.exit(1);
  }
};

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`\n[${signal}] Shutting down gracefully...`);
  await prisma.$disconnect();
  httpServer.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

start();
