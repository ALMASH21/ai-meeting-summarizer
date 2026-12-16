/**
 * Audio chunk validation.
 *
 * Client sends MediaRecorder slices as base64:
 *   { seq: 0, mime: 'audio/webm', data: '<base64>' }
 *
 * Rules enforced here (cheap, before anything touches memory/disk):
 *   - shape: integer seq >= 0, non-empty base64 string
 *   - type allowlist: only recognised container/codec mime types
 *   - size cap per chunk: guards the socket buffer and the process heap
 * The session-wide byte budget is enforced by the caller (index.js) and comes
 * from config.stt.maxAudioBytes, so a recording can never exceed what the
 * transcription engine will accept.
 */
const { ERROR_CODES } = require('./events');

/** Hard cap for ONE chunk (base64 decoded). MediaRecorder slices are ~30-80KB. */
const MAX_CHUNK_BYTES = 512 * 1024;

/** Accepted audio containers (Phase 3 STT provider may narrow this further). */
const ALLOWED_AUDIO_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
];

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

/** @returns {{ok:true, chunk:object} | {ok:false, code:string, message:string}} */
function validateChunk(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, code: ERROR_CODES.BAD_REQUEST, message: 'chunk must be an object' };
  }

  const { seq, data, mime } = payload;

  if (!Number.isInteger(seq) || seq < 0) {
    return { ok: false, code: ERROR_CODES.BAD_REQUEST, message: 'seq must be a non-negative integer' };
  }

  if (typeof data !== 'string' || data.length === 0) {
    return { ok: false, code: ERROR_CODES.BAD_REQUEST, message: 'data must be a base64 string' };
  }
  if (data.length % 4 !== 0 || !BASE64_RE.test(data)) {
    return { ok: false, code: ERROR_CODES.BAD_REQUEST, message: 'data is not valid base64' };
  }

  const bytes = Buffer.byteLength(data, 'base64');
  if (bytes === 0) {
    return { ok: false, code: ERROR_CODES.BAD_REQUEST, message: 'data decodes to an empty chunk' };
  }
  if (bytes > MAX_CHUNK_BYTES) {
    return {
      ok: false,
      code: ERROR_CODES.AUDIO_TOO_LARGE,
      message: `chunk exceeds ${MAX_CHUNK_BYTES} bytes`,
    };
  }

  // 'audio/webm;codecs=opus' -> 'audio/webm' (parameters are irrelevant to us)
  const normalized = String(mime || '')
    .toLowerCase()
    .split(';')[0]
    .trim();

  if (!ALLOWED_AUDIO_TYPES.includes(normalized)) {
    return {
      ok: false,
      code: ERROR_CODES.INVALID_AUDIO_TYPE,
      message: `unsupported audio type: ${mime || '(missing)'}`,
    };
  }

  return { ok: true, chunk: { seq, mime: normalized, bytes } };
}

/**
 * Reassemble the recording from accepted chunks.
 *
 * MediaRecorder slices are consecutive byte ranges of ONE container stream, so
 * concatenating their raw bytes reproduces a file the STT engine can open -
 * no parsing needed here. Chunks are sorted by `seq` first: network ordering
 * is not guaranteed, and a shuffled stream would corrupt the container header.
 *
 * @param {Array<{seq:number, bytes:Buffer}>} chunks
 * @returns {Buffer} the whole recording
 */
function assembleAudio(chunks) {
  if (!Array.isArray(chunks) || chunks.length === 0) return Buffer.alloc(0);

  const sorted = [...chunks].sort((a, b) => a.seq - b.seq);
  return Buffer.concat(sorted.map((c) => c.bytes));
}

module.exports = { validateChunk, assembleAudio, MAX_CHUNK_BYTES, ALLOWED_AUDIO_TYPES };
