/**
 * Socket.IO handshake authentication.
 *
 * Runs as `io.use(...)`, i.e. BEFORE any event handler can see the socket, so
 * an unauthenticated socket never joins a room. The token arrives as
 *     io(url, { auth: { token } })
 * and is verified with EXACTLY the same rules as the HTTP `protect` middleware
 * (shared `authenticateToken`) - one auth implementation, two transports.
 *
 * A rejection surfaces to the client as a `connect_error` with the reason.
 */
const { authenticateToken } = require('../middlewares/auth');
const logger = require('../utils/logger');

async function socketAuth(socket, next) {
  try {
    const cookieHeader = socket.handshake.headers?.cookie || '';
    const cookieToken = cookieHeader
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('meetly_token='))
      ?.slice('meetly_token='.length);
    const token = socket.handshake.auth?.token
      || socket.handshake.headers?.authorization
      || cookieToken;
    if (!token) {
      return next(new Error('Authentication required. Provide { auth: { token } }.'));
    }

    const user = await authenticateToken(
      String(token).replace(/^Bearer\s+/i, '').trim()
    );

    // Attached to the socket for every handler below.
    socket.data.user = user;
    return next();
  } catch (err) {
    logger.debug('Socket handshake rejected', { reason: err.message });
    // Message is the operational one from authenticateToken
    // ("Invalid or expired token" / "Account is deactivated" ...).
    return next(new Error(err.message || 'Unauthorized'));
  }
}

module.exports = { socketAuth };
