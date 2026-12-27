/**
 * Runs inside each Jest worker BEFORE the test framework/modules under test
 * load, so config/env.js (which reads process.env at require time) sees these
 * values.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-not-used-in-production';
process.env.JWT_EXPIRES_IN = '1h';
process.env.CORS_ORIGIN = 'http://localhost:5173';

// Effectively disable rate limiting so a test loop can make hundreds of calls
// without tripping the production-grade limits from .env.
process.env.RATE_LIMIT_MAX = '100000';
process.env.AUTH_RATE_LIMIT_MAX = '100000';
process.env.LOG_LEVEL = 'error';

// Phase 4/5/6: no Redis, no external AI, local audio storage in tests.
process.env.QUEUE_DRIVER = 'inline';
process.env.QUEUE_ATTEMPTS = '2'; // enough to prove retries, fast to finish
process.env.QUEUE_BACKOFF_MS = '10';
process.env.AI_PROVIDER = 'stub';
process.env.STT_PROVIDER = 'stub';
process.env.STORAGE_DRIVER = 'local';
process.env.KEEP_AUDIO = 'false';

jest.setTimeout(120000);
