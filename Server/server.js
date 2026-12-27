import http from 'http';
import env from './src/config/env.js';
import { connectDatabase, disconnectDatabase } from './src/config/database.js';
import { initSocket } from './src/config/socket.js';
import { startScheduledJobs, stopScheduledJobs } from './src/jobs/scheduler.js';
import app from './src/app.js';
import logger from './src/utils/logger.js';

let httpServer;

async function bootstrap() {
  await connectDatabase();

  // Auto-seed only in non-production when database has zero properties or missing dev customer
  if (env.NODE_ENV === 'development') {
    const Property = (await import('./src/models/Property.js')).default;
    const count = await Property.countDocuments({});
    if (count === 0) {
      logger.info('Empty development database detected; running initial development seed...');
      const { runDevelopmentSeed } = await import('./src/seeds/seedData.js');
      await runDevelopmentSeed();
    } else {
      const { ensureDemoCustomerBookings } = await import('./src/seeds/seedData.js');
      await ensureDemoCustomerBookings();
    }
  }

  httpServer = http.createServer(app);
  initSocket(httpServer);
  startScheduledJobs();

  httpServer.listen(env.PORT, () => {
    logger.info(`Hostelzzz API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
}

async function shutdown(signal) {
  logger.info(`Received ${signal}; shutting down gracefully...`);
  stopScheduledJobs();
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

bootstrap().catch((err) => {
  logger.error('Failed to start Hostelzzz server', { error: err.message, stack: err.stack });
  process.exit(1);
});
