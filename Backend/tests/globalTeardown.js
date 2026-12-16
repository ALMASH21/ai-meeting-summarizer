/** Stops the in-memory MongoDB started in tests/globalSetup.js. */
module.exports = async function globalTeardown() {
  if (global.__MONGOD__) {
    await global.__MONGOD__.stop();
    global.__MONGOD__ = undefined;
  }
};
