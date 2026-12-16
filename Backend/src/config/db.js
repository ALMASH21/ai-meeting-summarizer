/**
 * Mongo connection lifecycle.
 *
 * Kept separate from `app.js` so the Express app can be created (and tested)
 * without touching the database - tests point mongoose at an in-memory
 * MongoDB instead (see tests/globalSetup.js).
 */
const mongoose = require('mongoose');
const config = require('./env');
const logger = require('../utils/logger');

// Mongoose 7+ defaults to strict query filtering; being explicit documents it.
mongoose.set('strictQuery', true);

async function connectDB(uri = config.mongoUri) {
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000, // fail fast when Mongo is not reachable
  });
  logger.info(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('MongoDB disconnected');
  }
}

module.exports = { connectDB, disconnectDB, mongoose };
