/**
 * Wrap an async route handler so rejected promises reach the centralized
 * error handler instead of hanging the request (Express 4 does not catch
 * async rejections by itself).
 *
 * Usage: router.post('/x', asyncHandler(async (req, res) => { ... }))
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
