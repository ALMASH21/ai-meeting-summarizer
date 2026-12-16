/**
 * Jest global setup: boots an in-memory MongoDB before any test file runs.
 *
 * Why memory-server instead of the Docker Mongo?
 *   Tests must be reproducible on any machine/CI without requiring Docker to
 *   be running, and each `npm test` then starts from a perfectly empty, fully
 *   isolated database. The app still talks to a real MongoDB wire protocol -
 *   nothing is mocked.
 *
 * process.env set here IS inherited by Jest's worker processes, so the app
 * under test reads the same MONGO_URI.
 */
const { MongoMemoryServer } = require('mongodb-memory-server');

module.exports = async function globalSetup() {
  const mongod = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongod.getUri('meetly-test');

  // In-process globals are shared with globalTeardown (same runner process).
  global.__MONGOD__ = mongod;
};
