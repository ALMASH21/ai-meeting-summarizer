/**
 * Real speech-to-text provider: OpenAI Whisper-compatible transcription API.
 *
 * Active when STT_PROVIDER=openai and OPENAI_API_KEY is set (see the factory
 * in index.js). It posts the ASSEMBLED audio file as multipart/form-data to
 *     POST {baseUrl}/audio/transcriptions
 * and converts the verbose JSON response into the provider Segment contract.
 *
 * Engineering notes:
 *   - `fetchImpl` is injectable so the adapter is unit-testable without
 *     network access (tests pass a fake and assert the exact request).
 *   - A timeout (AbortController) prevents a hanging upstream from holding the
 *     socket session open forever; the socket layer replies processing:failed.
 *   - 25MB is the documented upload limit for this endpoint; callers enforce a
 *     session budget below it (config.stt.maxAudioBytes), this is defence in
 *     depth.
 *   - The API key never leaves the server (never reaches the frontend).
 */
const { TranscriptionError } = require('./provider');

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';

class OpenAITranscriptionProvider {
  constructor({
    apiKey,
    model = 'whisper-1',
    language,
    baseUrl = DEFAULT_BASE_URL,
    timeoutMs = 60_000,
    fetchImpl = globalThis.fetch,
  }) {
    if (!apiKey) {
      // Fail fast and clearly - a missing key must never silently degrade to
      // "no transcript".
      throw new TranscriptionError('OPENAI_API_KEY is required for STT_PROVIDER=openai', {
        code: 'stt_not_configured',
      });
    }
    if (typeof fetchImpl !== 'function') {
      throw new TranscriptionError('fetch is not available in this runtime', {
        code: 'stt_not_configured',
      });
    }

    this.name = 'openai';
    this.apiKey = apiKey;
    this.model = model;
    this.language = language;
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.timeoutMs = timeoutMs;
    this.fetch = fetchImpl;
  }

  async transcribe(audio, { mime = 'application/octet-stream', meetingId } = {}) {
    if (!Buffer.isBuffer(audio) || audio.length === 0) {
      throw new TranscriptionError('No audio received for this recording', {
        code: 'empty_audio',
      });
    }

    const form = new FormData();
    // Node 20+ exposes File globally; keep the original container extension so
    // the server can sniff the format.
    form.append('file', new File([audio], `meeting-${meetingId || 'audio'}.${extFor(mime)}`, {
      type: mime,
    }));
    form.append('model', this.model);
    if (this.language) form.append('language', this.language);
    form.append('response_format', 'verbose_json'); // segments with timings

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res;
    try {
      res = await this.fetch(`${this.baseUrl}/audio/transcriptions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.apiKey}` },
        body: form,
        signal: controller.signal,
      });
    } catch (err) {
      throw new TranscriptionError(
        err?.name === 'AbortError'
          ? `Transcription timed out after ${this.timeoutMs}ms`
          : `Transcription request failed: ${err.message}`,
        { code: err?.name === 'AbortError' ? 'stt_timeout' : 'stt_unreachable', cause: err }
      );
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      // Never include the upstream body verbatim: it can echo request data.
      const detail = await safeDetail(res);
      throw new TranscriptionError(`Transcription failed upstream (HTTP ${res.status})${detail}`, {
        code: 'stt_upstream_error',
        status: res.status,
      });
    }

    let payload;
    try {
      payload = await res.json();
    } catch (err) {
      throw new TranscriptionError('Transcription returned a malformed response', {
        code: 'stt_bad_response',
        cause: err,
      });
    }

    return {
      provider: this.name,
      segments: normalizeSegments(payload),
    };
  }
}

/** Map a mime type to a file extension the API accepts. */
function extFor(mime) {
  const map = {
    'audio/webm': 'webm',
    'audio/ogg': 'ogg',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/mp4': 'm4a',
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/aac': 'aac',
  };
  return map[String(mime).toLowerCase().split(';')[0].trim()] || 'webm';
}

/**
 * Normalise whatever the API returned into Segment[].
 * Accepts verbose_json `segments`, a plain `text`, or a `words` array - so a
 * model change on the provider side cannot empty our transcript silently.
 */
function normalizeSegments(payload) {
  if (!payload || typeof payload !== 'object') return [];

  if (Array.isArray(payload.segments) && payload.segments.length > 0) {
    return payload.segments
      .map((s) => ({
        start: Number.isFinite(s.start) ? s.start : undefined,
        end: Number.isFinite(s.end) ? s.end : undefined,
        text: String(s.text ?? '').trim(),
      }))
      .filter((s) => s.text.length > 0);
  }

  if (Array.isArray(payload.words) && payload.words.length > 0) {
    // Join words into one segment per ~5 seconds of speech.
    const segments = [];
    let current = { start: payload.words[0].start ?? 0, end: 0, text: '' };
    for (const w of payload.words) {
      const text = String(w.word ?? '').trim();
      current.text = `${current.text} ${text}`.trim();
      current.end = w.end ?? current.end;
      if (current.end - current.start >= 5) {
        segments.push(current);
        current = { start: current.end, end: current.end, text: '' };
      }
    }
    if (current.text) segments.push(current);
    return segments;
  }

  const text = String(payload.text ?? '').trim();
  return text ? [{ start: 0, text }] : [];
}

/** Short, non-leaky hint from an upstream error body. */
async function safeDetail(res) {
  try {
    const body = await res.json();
    const message = body?.error?.message;
    return message ? `: ${String(message).slice(0, 200)}` : '';
  } catch {
    return '';
  }
}

module.exports = { OpenAITranscriptionProvider, normalizeSegments, extFor };
