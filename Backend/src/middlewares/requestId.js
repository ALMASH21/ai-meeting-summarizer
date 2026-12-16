/**
 * Request correlation id (Phase 6).
 *
 * Every response carries `x-request-id`; the same id appears in request/error
 * logs. An upstream proxy may supply one, but only a short, safe value is
 * accepted - otherwise a client could inject arbitrary text into log lines.
 */
const crypto = require('node:crypto');

const SAFE_ID = /^[A-Za-z0-9._:-]{1,100}$/;

function requestId(req, res, next) {
  const incoming = req.headers['x-request-id'];
  req.id = typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : crypto.randomUUID();
  res.setHeader('x-request-id', req.id);
  next();
}

module.exports = requestId;
