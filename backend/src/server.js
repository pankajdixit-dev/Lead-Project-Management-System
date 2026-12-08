const app = require('./app');
const config = require('./config/env');
const prisma = require('./config/db');
const {
  startNotificationScheduler,
  stopNotificationScheduler,
} = require('./jobs/notificationScheduler');

let httpServer = null;

const shutdown = async (signal) => {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  stopNotificationScheduler();

  if (httpServer) {
    await new Promise((resolve) => {
      httpServer.close(() => resolve());
    });
  }

  await prisma.$disconnect();
  process.exit(0);
};

const startServer = async () => {
  try {
    if (!config.databaseUrl) {
      throw new Error('DATABASE_URL is not configured in backend/.env');
    }

    await prisma.$connect();
    console.log('Connected to PostgreSQL database successfully.');

    httpServer = app.listen(config.port, () => {
      console.log(`Server running on http://localhost:${config.port}`);
      startNotificationScheduler();
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
