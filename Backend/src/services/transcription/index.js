/**
 * Transcription provider factory (env driven).
 *
 *   STT_PROVIDER=stub    (default) - offline, deterministic, no key needed
 *   STT_PROVIDER=openai            - requires OPENAI_API_KEY
 *
 * The instance is created lazily and cached: providers hold configuration
 * (and possibly a connection pool), so one per process is enough.
 *
 * The socket layer imports ONLY `getTranscriber()` - switching engines is a
 * .env change, never a code change.
 */
const config = require('../../config/env');
const { StubTranscriptionProvider } = require('./stubProvider');
const { OpenAITranscriptionProvider } = require('./openaiProvider');
const { TranscriptionError } = require('./provider');
const { mapSegmentsToTranscript } = require('./segments');

let cached = null;

function getTranscriber() {
  if (cached) return cached;

  const { provider, openai } = config.stt;

  if (provider === 'openai') {
    cached = new OpenAITranscriptionProvider(openai);
  } else if (provider === 'stub') {
    cached = new StubTranscriptionProvider();
  } else {
    throw new TranscriptionError(`Unknown STT_PROVIDER "${provider}" (expected stub|openai)`, {
      code: 'stt_not_configured',
    });
  }

  return cached;
}

/** Test hook: forget the cached provider (tests swap implementations). */
function resetTranscriber() {
  cached = null;
}

/** Test hook: install a provider directly (e.g. one that always fails). */
function setTranscriber(provider) {
  cached = provider;
}

module.exports = {
  getTranscriber,
  resetTranscriber,
  setTranscriber,
  mapSegmentsToTranscript,
  TranscriptionError,
};
