/**
 * Minimal leveled logger.
 *
 * Deliberately dependency-free: the app only needs structured-ish lines and
 * log-level filtering. Swap for pino later if log aggregation is needed -
 * every call site uses the same 4 methods, so the swap is one file.
 */
const config = require('../config/env');

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const threshold = LEVELS[config.logLevel] ?? LEVELS.info;

/** Never log whole objects that may contain passwords/tokens. */
function sanitize(value) {
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (value && typeof value === 'object') {
    const copy = { ...value };
    for (const key of ['password', 'token', 'authorization', 'secret']) {
      if (key in copy) copy[key] = '[REDACTED]';
    }
    return copy;
  }
  return value;
}

function write(level, message, meta) {
  if (LEVELS[level] > threshold) return;
  const line = {
    time: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta: sanitize(meta) } : {}),
  };
  const out = JSON.stringify(line);
  if (level === 'error') console.error(out);
  else if (level === 'warn') console.warn(out);
  else console.log(out);
}

module.exports = {
  error: (msg, meta) => write('error', msg, meta),
  warn: (msg, meta) => write('warn', msg, meta),
  info: (msg, meta) => write('info', msg, meta),
  debug: (msg, meta) => write('debug', msg, meta),
};
