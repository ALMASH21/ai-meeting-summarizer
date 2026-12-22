/**
 * Audio persistence.
 *
 * Phase 4 changed the lifecycle: assembled audio is saved BEFORE a
 * transcription job is enqueued, so the worker can read it from storage
 * instead of receiving a large Buffer through Redis. On success the file is
 * deleted (unless KEEP_AUDIO=true); on failure it is kept so a retry can
 * re-run the exact same recording.
 *
 * Phase 6 replaced direct `fs` calls with the storage adapter, so the same
 * code works with local disk, S3, or authenticated Cloudinary storage.
 */
const crypto = require('node:crypto');
const path = require('node:path');
const logger = require('./logger');
const { getStorage } = require('../services/storage');
const { ROOT } = require('../services/storage/localDriver');

/** Local directory used by the default driver (kept for tests/tools). */
const STORAGE_DIR = path.join(ROOT, 'audio');

const EXT_BY_MIME = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/aac': 'aac',
};

function extFor(mime) {
  return EXT_BY_MIME[String(mime || '').toLowerCase().split(';')[0].trim()] || 'bin';
}

/** Opaque key for one recording. Never contains user-controlled path parts. */
function audioKey(meetingId, mime) {
  const safeId = String(meetingId || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '');
  const suffix = crypto.randomBytes(4).toString('hex');
  return `audio/${safeId}-${Date.now()}-${suffix}.${extFor(mime)}`;
}

/**
 * Persist one assembled recording.
 * @returns {Promise<{key:string, location:string, bytes:number}|null>}
 *   null when there is nothing to save (empty recording).
 */
async function saveAudio(audio, { meetingId, mime = 'audio/webm' } = {}) {
  if (!Buffer.isBuffer(audio) || audio.length === 0) return null;

  const key = audioKey(meetingId, mime);
  const stored = await getStorage().save(audio, key);
  logger.debug('Audio stored', { key: stored.key, bytes: stored.bytes, driver: getStorage().name });
  return stored;
}

async function readAudio(key) {
  if (!key) return null;
  return getStorage().read(key);
}

async function deleteAudio(key) {
  if (!key) return;
  await getStorage().remove(key);
}

/**
 * Backwards-compatible helper from Phase 3: save audio after a failure and
 * return its human-readable location. Kept because the retry worker and the
 * existing tests/tools use it.
 */
async function saveFailedAudio(audio, { meetingId, mime } = {}) {
  try {
    const stored = await saveAudio(audio, { meetingId, mime });
    if (!stored) return null;
    logger.warn('Audio stored after transcription failure', {
      location: stored.location,
      bytes: stored.bytes,
    });
    return stored.location;
  } catch (err) {
    // Losing the diagnostic copy must not mask the original failure.
    logger.error('Could not store audio for a failed transcription', {
      meetingId,
      message: err.message,
    });
    return null;
  }
}

module.exports = {
  saveAudio,
  readAudio,
  deleteAudio,
  saveFailedAudio,
  audioKey,
  extFor,
  STORAGE_DIR,
  EXT_BY_MIME,
};
