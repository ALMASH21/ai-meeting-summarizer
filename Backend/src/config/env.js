/**
 * Central environment / configuration loader.
 *
 * Why this file exists:
 *   - process.env is read in exactly ONE place, so nothing else in the app
 *     can accidentally depend on a raw environment variable name.
 *   - Production refuses to boot without a real JWT_SECRET (fail fast instead
 *     of silently signing tokens with a guessable secret).
 *   - Developers get safe defaults for everything else and can override them
 *     from a `.env` file (see .env.example).
 */
const path = require('path');
const dotenv = require('dotenv');

// Load <repo>/.env regardless of the directory the process was started from.
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

/** Values that must be provided explicitly when running in production. */
function requiredInProduction(name) {
  if (isProduction && !process.env[name]) {
    throw new Error(`[config] Missing required environment variable: ${name}`);
  }
}

requiredInProduction('JWT_SECRET');
requiredInProduction('MONGO_URI');

// Choosing a real speech-to-text engine without its key is a configuration
// bug, not something to discover at 2am mid-recording - fail on boot.
const STT_PROVIDER = (process.env.STT_PROVIDER || 'stub').toLowerCase();
if (STT_PROVIDER === 'openai' && !process.env.OPENAI_API_KEY) {
  throw new Error(
    '[config] STT_PROVIDER=openai requires OPENAI_API_KEY in the environment (.env)'
  );
}
if (STT_PROVIDER !== 'openai' && STT_PROVIDER !== 'stub') {
  throw new Error(`[config] Unknown STT_PROVIDER "${STT_PROVIDER}" (expected stub|openai)`);
}

// --- Phase 4: background jobs ------------------------------------------------
// `inline` runs jobs in-process (dev/test, zero infrastructure); `bullmq` uses
// Redis (production default). Unknown values fail on boot instead of silently
// falling back to a driver the operator did not ask for.
const QUEUE_DRIVER = (
  process.env.QUEUE_DRIVER || (isProduction ? 'bullmq' : 'inline')
).toLowerCase();
if (QUEUE_DRIVER !== 'inline' && QUEUE_DRIVER !== 'bullmq') {
  throw new Error(`[config] Unknown QUEUE_DRIVER "${QUEUE_DRIVER}" (expected inline|bullmq)`);
}

// --- Phase 5: AI summaries ---------------------------------------------------
const AI_PROVIDER = (process.env.AI_PROVIDER || 'stub').toLowerCase();
if (AI_PROVIDER !== 'stub' && AI_PROVIDER !== 'openai') {
  throw new Error(`[config] Unknown AI_PROVIDER "${AI_PROVIDER}" (expected stub|openai)`);
}
if (AI_PROVIDER === 'openai' && !process.env.OPENAI_API_KEY) {
  throw new Error(
    '[config] AI_PROVIDER=openai requires OPENAI_API_KEY in the environment (.env)'
  );
}

// --- Phase 6: audio object storage ------------------------------------------
const STORAGE_DRIVER = (process.env.STORAGE_DRIVER || 'local').toLowerCase();
if (!['local', 's3', 'cloudinary'].includes(STORAGE_DRIVER)) {
  throw new Error(
    `[config] Unknown STORAGE_DRIVER "${STORAGE_DRIVER}" (expected local|s3|cloudinary)`
  );
}
if (STORAGE_DRIVER === 's3' && !process.env.S3_BUCKET) {
  throw new Error('[config] STORAGE_DRIVER=s3 requires S3_BUCKET in the environment (.env)');
}
if (
  STORAGE_DRIVER === 'cloudinary' &&
  (!process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET)
) {
  throw new Error(
    '[config] STORAGE_DRIVER=cloudinary requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in the environment (.env)'
  );
}

// Development/test fallback secret. It is intentionally insecure and loud:
// a warning is printed so nobody ships it to production by accident.
const JWT_SECRET =
  process.env.JWT_SECRET ||
  'dev-only-insecure-secret-do-not-use-in-production';

if (!process.env.JWT_SECRET && !isProduction) {
  // eslint-disable-next-line no-console
  console.warn(
    '[config] JWT_SECRET is not set - using an insecure development secret. Set it in .env before deploying.'
  );
}

/**
 * CORS_ORIGIN may be a single origin ("http://localhost:5173") or a
 * comma-separated list. `*` (or an empty value) means "any origin", which is
 * only acceptable outside production.
 */
function parseOrigins(raw) {
  if (!raw || raw.trim() === '*') return isProduction ? [] : '*';
  return raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

/** Coerce an env var to a positive integer with a fallback. */
function int(raw, fallback) {
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Coerce common truthy/falsey strings to a boolean. */
function bool(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(raw).toLowerCase());
}

module.exports = {
  NODE_ENV,
  isProduction,
  isTest: NODE_ENV === 'test',
  port: int(process.env.PORT, 5000),

  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/meetly',

  jwt: {
    secret: JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
  },

  cors: {
    origin: parseOrigins(process.env.CORS_ORIGIN),
    credentials: true,
  },

  limits: {
    body: process.env.BODY_LIMIT || '1mb',
    // Global API limiter.
    rateWindowMs: int(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    rateMax: int(process.env.RATE_LIMIT_MAX, 300),
    // Stricter limiter for the auth endpoints (brute-force protection).
    authRateMax: int(process.env.AUTH_RATE_LIMIT_MAX, 10),
    passwordResetMax: int(process.env.PASSWORD_RESET_RATE_LIMIT_MAX, 5),
  },

  /**
   * Speech-to-text configuration.
   * `maxAudioBytes` doubles as the per-recording session budget: it is cheaper
   * to stop an upload at the limit than to accept audio the engine will
   * reject afterwards (the OpenAI transcription endpoint caps at 25MB).
   */
  stt: {
    provider: STT_PROVIDER,
    maxAudioBytes: int(process.env.MAX_AUDIO_BYTES, 25 * 1024 * 1024),
    openai: {
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.STT_MODEL || 'whisper-1',
      language: process.env.STT_LANGUAGE || undefined, // let the engine detect
      baseUrl: process.env.STT_BASE_URL || undefined,
      timeoutMs: int(process.env.STT_TIMEOUT_MS, 60_000),
    },
  },

  /**
   * Background job queue (Phase 4).
   * `inline` is the default outside production so `npm run dev` and `npm test`
   * need no Redis; production defaults to BullMQ. `redisUrl` is still parsed
   * in inline mode so a later switch is a single env change.
   */
  queue: {
    driver: QUEUE_DRIVER,
    redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
    name: process.env.QUEUE_NAME || 'meetly',
    concurrency: int(process.env.QUEUE_CONCURRENCY, 2),
    attempts: int(process.env.QUEUE_ATTEMPTS, 3),
    backoffMs: int(process.env.QUEUE_BACKOFF_MS, 2_000),
    jobTimeoutMs: int(process.env.QUEUE_JOB_TIMEOUT_MS, 120_000),
  },

  /**
   * AI summarisation (Phase 5). The same OPENAI_API_KEY powers STT and AI;
   * both are server-side only and never reach the frontend.
   */
  ai: {
    provider: AI_PROVIDER,
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    baseUrl: process.env.AI_BASE_URL || undefined,
    timeoutMs: int(process.env.AI_TIMEOUT_MS, 60_000),
    maxTranscriptChars: int(process.env.AI_MAX_TRANSCRIPT_CHARS, 24_000),
    openai: {
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.AI_MODEL || 'gpt-4o-mini',
      baseUrl: process.env.AI_BASE_URL || undefined,
      timeoutMs: int(process.env.AI_TIMEOUT_MS, 60_000),
    },
  },

  /**
   * Audio storage (Phase 6). `local` writes to STORAGE_LOCAL_DIR (default
   * `storage/`); `s3` uses S3-compatible storage; `cloudinary` stores
   * authenticated audio assets.
   * Failed recordings are always kept for retry; successful ones are deleted
   * unless KEEP_AUDIO=true.
   */
  storage: {
    driver: STORAGE_DRIVER,
    localDir: process.env.STORAGE_LOCAL_DIR || 'storage',
    keepAudio: bool(process.env.KEEP_AUDIO, false),
    s3: {
      bucket: process.env.S3_BUCKET,
      region: process.env.S3_REGION || 'us-east-1',
      endpoint: process.env.S3_ENDPOINT || undefined,
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      forcePathStyle: bool(process.env.S3_FORCE_PATH_STYLE, false),
    },
    cloudinary: {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      apiSecret: process.env.CLOUDINARY_API_SECRET,
    },
  },

  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  email: {
    smtp: {
      host: process.env.SMTP_HOST,
      port: int(process.env.SMTP_PORT, 587),
      secure: bool(process.env.SMTP_SECURE, Number(process.env.SMTP_PORT) === 465),
      user: process.env.SMTP_USER,
      password: process.env.SMTP_PASS,
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
    },
  },

  /**
   * Cross-process realtime fan-out. When BullMQ is used, a standalone worker
   * process must be able to tell the API's sockets what happened; events go
   * through Redis pub/sub. Set REALTIME_REDIS=false to force in-process only.
   */
  realtime: {
    redisUrl:
      process.env.REALTIME_REDIS === 'false'
        ? null
        : QUEUE_DRIVER === 'bullmq'
          ? process.env.REDIS_URL || 'redis://127.0.0.1:6379'
          : null,
    channel: process.env.REALTIME_CHANNEL || 'meetly:events',
  },

  logLevel: process.env.LOG_LEVEL || (NODE_ENV === 'test' ? 'error' : 'info'),
};
