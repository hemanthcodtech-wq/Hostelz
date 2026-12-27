import mongoose from 'mongoose';
import env from './env.js';
import logger from '../utils/logger.js';

let memoryServer = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = env.MONGO_URI;

  if (env.USE_IN_MEMORY_DB && env.NODE_ENV !== 'production') {
    const { MongoMemoryReplSet } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    uri = memoryServer.getUri('hostelzzz');
    logger.info('Started in-memory MongoDB Replica Set (rs0) for local development');
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 20000,
    maxPoolSize: 20,
  });

  logger.info(`Connected to MongoDB (${env.USE_IN_MEMORY_DB ? 'in-memory replicaSet' : 'configured URI'})`);
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
