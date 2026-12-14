import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { runDevelopmentSeed } from './seedData.js';
import logger from '../utils/logger.js';

async function main() {
  const reset = process.argv.includes('--reset');
  await connectDatabase();
  await runDevelopmentSeed({ reset });
  await disconnectDatabase();
  logger.info('Seed CLI finished');
  process.exit(0);
}

main().catch(async (err) => {
  logger.error('Seed CLI failed', { error: err.message });
  await disconnectDatabase();
  process.exit(1);
});
