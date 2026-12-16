/**
 * Phase 3 test suite: speech-to-text.
 *
 * Proves, without any external service or API key:
 *   - the provider factory (env-driven, cached, swappable)
 *   - the stub provider's contract (segments, timings, empty-audio rejection)
 *   - the OpenAI adapter's exact REQUEST (URL, auth header, multipart fields)
 *     and its error taxonomy (upstream / network / malformed / timeout)
 *     via an injected fake fetch - no network access in tests
 *   - segment -> transcript line mapping (shape the frontend consumes)
 *   - audio reassembly (seq ordering)
 *   - the FAILURE path end to end: provider throws -> processing:failed with
 *     audioSaved, meeting stays 'processing' in MongoDB, transcript untouched
 */
const fs = require('node:fs/promises');
const path = require('node:path');
const request = require('supertest');
const { io: ioClient } = require('socket.io-client');

const { app, connect, reset, disconnect, authedUser, meetingPayload, startServer } = require('./helpers');
const {
  getTranscriber,
  resetTranscriber,
  setTranscriber,
  mapSegmentsToTranscript,
  TranscriptionError,
} = require('../src/services/transcription');
const { StubTranscriptionProvider, BYTES_PER_SEGMENT } = require('../src/services/transcription/stubProvider');
const {
  OpenAITranscriptionProvider,
  normalizeSegments,
} = require('../src/services/transcription/openaiProvider');
const { assembleAudio } = require('../src/socket/audio');
const { saveFailedAudio, STORAGE_DIR } = require('../src/utils/audioStore');
const { CLIENT_EVENTS, SERVER_EVENTS } = require('../src/socket/events');

afterEach(() => resetTranscriber()); // never leak a swapped-in provider

// --- 1. provider factory ----------------------------------------------------

describe('provider factory', () => {
  test('defaults to the offline stub (no key required)', () => {
    const provider = getTranscriber();
    expect(provider).toBeInstanceOf(StubTranscriptionProvider);
    expect(provider.name).toBe('stub');
    expect(getTranscriber()).toBe(provider); // cached, one instance per process
  });

  test('swap + reset round-trips back to the factory default', () => {
    const fake = { name: 'fake', transcribe: async () => ({ provider: 'fake', segments: [] }) };
    setTranscriber(fake);
    expect(getTranscriber()).toBe(fake);

    resetTranscriber();
    expect(getTranscriber().name).toBe('stub');
  });
});

// --- 2. stub provider --------------------------------------------------------

describe('stub transcription provider', () => {
  const provider = new StubTranscriptionProvider();

  test('rejects empty/absent audio with a typed error', async () => {
    await expect(provider.transcribe(Buffer.alloc(0))).rejects.toMatchObject({
      name: 'TranscriptionError',
      code: 'empty_audio',
    });
    await expect(provider.transcribe(undefined)).rejects.toBeInstanceOf(TranscriptionError);
  });

  test('one segment per BYTES_PER_SEGMENT of audio, with increasing timings', async () => {
    const audio = Buffer.alloc(BYTES_PER_SEGMENT * 2 + 1); // -> 3 segments
    const { provider: name, segments } = await provider.transcribe(audio, { mime: 'audio/webm' });

    expect(name).toBe('stub');
    expect(segments).toHaveLength(3);
    for (let i = 0; i < segments.length; i++) {
      expect(segments[i].text).toEqual(expect.any(String));
      expect(segments[i].text.length).toBeGreaterThan(0);
      expect(segments[i].speaker).toEqual(expect.any(String));
      expect(segments[i].start).toBe(i * 5);
      expect(segments[i].end).toBe((i + 1) * 5);
    }
  });

  test('deterministic: same audio, same segments', async () => {
    const audio = Buffer.alloc(40_000);
    const a = await provider.transcribe(audio);
    const b = await provider.transcribe(audio);
    expect(a).toEqual(b);
  });
});

// --- 3. OpenAI adapter (fake fetch, exact request asserted) ------------------

describe('OpenAI transcription adapter', () => {
  const audio = Buffer.from('fake-webm-bytes');

  /** Builds a provider whose fetch is a spy returning `response`. */
  function withFetch(response) {
    const calls = [];
    const fetchImpl = async (url, options) => {
      calls.push({ url, options });
      if (response instanceof Error) throw response;
      return response;
    };
    const provider = new OpenAITranscriptionProvider({ apiKey: 'sk-test-key', fetchImpl });
    return { provider, calls };
  }

  test('posts multipart to /audio/transcriptions with key, model and timings', async () => {
    const { provider, calls } = withFetch({
      ok: true,
      json: async () => ({
        text: 'ignored when segments exist',
        segments: [{ start: 0.2, end: 4.8, text: ' Hello world ' }],
      }),
    });

    const result = await provider.transcribe(audio, { mime: 'audio/webm', meetingId: 'abc123' });

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.openai.com/v1/audio/transcriptions');
    expect(calls[0].options.method).toBe('POST');
    // The key never leaves the server - only the Authorization header has it.
    expect(calls[0].options.headers.Authorization).toBe('Bearer sk-test-key');

    const form = calls[0].options.body;
    expect(form).toBeInstanceOf(FormData);
    expect(form.get('model')).toBe('whisper-1');
    expect(form.get('response_format')).toBe('verbose_json');
    const file = form.get('file');
    expect(file.name).toMatch(/\.webm$/); // extension follows the mime type
    expect(file.type).toBe('audio/webm');

    expect(result.provider).toBe('openai');
    expect(result.segments).toEqual([{ start: 0.2, end: 4.8, text: 'Hello world' }]);
  });

  test('a non-2xx upstream response becomes stt_upstream_error with the status', async () => {
    const { provider } = withFetch({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'rate limit exceeded' } }),
    });

    await expect(provider.transcribe(audio, { mime: 'audio/webm' })).rejects.toMatchObject({
      name: 'TranscriptionError',
      code: 'stt_upstream_error',
      status: 429,
      message: expect.stringContaining('rate limit exceeded'),
    });
  });

  test('a network failure becomes stt_unreachable (not a raw fetch error)', async () => {
    const { provider } = withFetch(new Error('ECONNREFUSED 1.2.3.4:443'));

    await expect(provider.transcribe(audio, { mime: 'audio/webm' })).rejects.toMatchObject({
      code: 'stt_unreachable',
      message: expect.stringContaining('ECONNREFUSED'),
    });
  });

  test('a malformed success body becomes stt_bad_response', async () => {
    const { provider } = withFetch({ ok: true, json: async () => { throw new Error('not json'); } });

    await expect(provider.transcribe(audio, { mime: 'audio/webm' })).rejects.toMatchObject({
      code: 'stt_bad_response',
    });
  });

  test('a hanging upstream aborts with stt_timeout', async () => {
    const provider = new OpenAITranscriptionProvider({
      apiKey: 'sk-test-key',
      timeoutMs: 20,
      // Never resolves; honours the abort signal like a real fetch.
      fetchImpl: (url, { signal }) =>
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () =>
            reject(Object.assign(new Error('This operation was aborted'), { name: 'AbortError' }))
          );
        }),
    });

    await expect(provider.transcribe(audio, { mime: 'audio/webm' })).rejects.toMatchObject({
      code: 'stt_timeout',
      message: expect.stringContaining('timed out'),
    });
  });

  test('a missing API key fails fast (never a silent empty transcript)', () => {
    expect(() => new OpenAITranscriptionProvider({ apiKey: '' })).toThrow(/OPENAI_API_KEY/);
  });

  test('rejects empty audio before any network call', async () => {
    const { provider, calls } = withFetch({ ok: true, json: async () => ({ text: '' }) });
    await expect(provider.transcribe(Buffer.alloc(0))).rejects.toMatchObject({ code: 'empty_audio' });
    expect(calls).toHaveLength(0);
  });
});

// --- 4. response normalisation ------------------------------------------------

describe('normalizeSegments', () => {
  test('uses verbose_json segments when present', () => {
    expect(normalizeSegments({ segments: [{ start: 1, end: 2, text: ' hi ' }, { text: '   ' }] }))
      .toEqual([{ start: 1, end: 2, text: 'hi' }]);
  });

  test('falls back to grouping words into ~5s chunks', () => {
    const words = [
      { word: 'one', start: 0, end: 2 },
      { word: 'two', start: 2, end: 4 },
      { word: 'three', start: 4, end: 7 },
    ];
    const segments = normalizeSegments({ words });
    expect(segments.length).toBeGreaterThanOrEqual(1);
    expect(segments[0].text).toContain('one');
  });

  test('falls back to plain text, and to [] for garbage', () => {
    expect(normalizeSegments({ text: 'just text' })).toEqual([{ start: 0, text: 'just text' }]);
    expect(normalizeSegments(null)).toEqual([]);
    expect(normalizeSegments({})).toEqual([]);
    expect(normalizeSegments({ text: '   ' })).toEqual([]);
  });
});

// --- 5. segment -> transcript line mapping ------------------------------------

describe('mapSegmentsToTranscript', () => {
  test('produces the durable line shape with unique ids', () => {
    const lines = mapSegmentsToTranscript([
      { speaker: 'Alex Morgan', start: 0, text: '  Hello  ' },
      { speaker: 'Sam Rivera', start: 12.4, text: 'World' },
    ]);

    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual({
      id: expect.any(String),
      speaker: 'Alex Morgan',
      timestamp: 0,
      text: 'Hello',
    });
    expect(lines[1].timestamp).toBe(12); // seconds, rounded
    expect(lines[0].id).not.toBe(lines[1].id);
  });

  test('drops empty text, fills missing speaker/timestamp', () => {
    const lines = mapSegmentsToTranscript(
      [{ text: '   ' }, { text: 'kept', start: undefined }],
      { defaultSpeaker: 'Priya Shah' }
    );

    expect(lines).toHaveLength(1); // blank segment never reaches MongoDB
    expect(lines[0].speaker).toBe('Priya Shah');
    expect(lines[0].timestamp).toBe(5); // index * secondsPerSegment fallback
  });

  test('uses the stable placeholder when nothing supplies a speaker', () => {
    const [line] = mapSegmentsToTranscript([{ text: 'x' }]);
    expect(line.speaker).toBe('Speaker 1');
  });

  test('handles a non-array input defensively', () => {
    expect(mapSegmentsToTranscript(undefined)).toEqual([]);
    expect(mapSegmentsToTranscript('nope')).toEqual([]);
  });
});

// --- 6. audio reassembly --------------------------------------------------------

describe('assembleAudio', () => {
  test('concatenates chunks in seq order even when sent out of order', () => {
    const result = assembleAudio([
      { seq: 2, bytes: Buffer.from('C') },
      { seq: 0, bytes: Buffer.from('A') },
      { seq: 1, bytes: Buffer.from('B') },
    ]);
    expect(result.toString()).toBe('ABC');
  });

  test('returns an empty buffer for no chunks', () => {
    expect(assembleAudio([]).length).toBe(0);
    expect(assembleAudio(undefined).length).toBe(0);
  });
});

// --- 7. failure handling on disk ------------------------------------------------

describe('saveFailedAudio', () => {
  test('writes the recording to storage/audio and returns the path', async () => {
    const target = await saveFailedAudio(Buffer.from('audio-bytes'), {
      meetingId: '64b000000000000000000000',
      mime: 'audio/webm',
    });

    expect(target).toMatch(/^storage[\\/]audio[\\/].*\.webm$/);
    const contents = await fs.readFile(path.resolve(target));
    expect(contents.toString()).toBe('audio-bytes');

    await fs.rm(path.resolve(target), { force: true });
  });

  test('returns null when there is no audio to save', async () => {
    expect(await saveFailedAudio(Buffer.alloc(0))).toBeNull();
    expect(await saveFailedAudio(null)).toBeNull();
  });
});

// --- 8. end to end: provider failure -> processing:failed + audio kept ---------

describe('recording pipeline when transcription fails', () => {
  let harness;

  beforeAll(async () => {
    await connect();
    harness = await startServer();
  });
  beforeEach(reset);
  afterAll(async () => {
    if (harness) await harness.close();
    await disconnect();
  });

  const emitAck = (socket, event, ...args) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`no ack for ${event}`)), 4000);
      socket.emit(event, ...args, (res) => {
        clearTimeout(timer);
        resolve(res);
      });
    });

  async function waitFor(predicate, timeout = 4000) {
    const started = Date.now();
    for (;;) {
      if (predicate()) return;
      if (Date.now() - started > timeout) throw new Error('waitFor timed out');
      await new Promise((r) => setTimeout(r, 20));
    }
  }

  test('provider crash -> processing:failed, audioSaved, meeting stays processing', async () => {
    // The engine "goes down" exactly at transcription time.
    setTranscriber({
      name: 'exploding',
      transcribe: async () => {
        throw new TranscriptionError('engine exploded', { code: 'stt_upstream_error' });
      },
    });

    const before = await fs.readdir(STORAGE_DIR).catch(() => []);

    const user = await authedUser();
    const create = await user.post('/api/v1/meetings').send(meetingPayload({ title: 'Failure path' }));
    const meeting = create.body.data;

    const client = ioClient(`http://127.0.0.1:${harness.port}`, {
      auth: { token: user.token },
      reconnection: false,
      transports: ['websocket'],
      timeout: 4000,
    });
    await new Promise((resolve, reject) => {
      client.on('connect', resolve);
      client.on('connect_error', reject);
    });

    const events = { failed: [], completed: [], statuses: [] };
    client.on(SERVER_EVENTS.PROCESSING_FAILED, (p) => events.failed.push(p));
    client.on(SERVER_EVENTS.PROCESSING_COMPLETED, (p) => events.completed.push(p));
    client.on(SERVER_EVENTS.MEETING_STATUS, (p) => events.statuses.push(p.status));

    expect((await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, meeting.id)).ok).toBe(true);
    expect((await emitAck(client, CLIENT_EVENTS.RECORDING_START)).ok).toBe(true);
    for (let seq = 0; seq < 4; seq++) {
      const ack = await emitAck(client, CLIENT_EVENTS.AUDIO_CHUNK, {
        seq,
        mime: 'audio/webm',
        data: Buffer.alloc(4096, 1).toString('base64'),
      });
      expect(ack.ok).toBe(true);
    }

    const stop = await emitAck(client, CLIENT_EVENTS.RECORDING_STOP);
    expect(stop.ok).toBe(true); // accepted + queued
    expect(stop.data.queued).toBe(true);

    // The failure surfaces asynchronously, after the final retry.
    await waitFor(() => events.failed.length === 1);
    expect(events.failed[0].audioSaved).toBe(true);
    expect(events.failed[0].reason).toContain('engine exploded');
    expect(events.completed).toHaveLength(0);
    expect(events.statuses).toEqual(['idle', 'recording', 'processing', 'failed']);

    // The user's audio must survive the failure (retry-ability).
    const after = await fs.readdir(STORAGE_DIR).catch(() => []);
    const created = after.filter((f) => !before.includes(f));
    expect(created.length).toBe(1);
    for (const file of created) await fs.rm(path.join(STORAGE_DIR, file), { force: true });

    // MongoDB: stuck in 'processing' (the retry worker's marker), no transcript.
    const res = await request(app)
      .get(`/api/v1/meetings/${meeting.id}`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('processing');
    expect(res.body.data.transcript).toHaveLength(0);

    client.disconnect();
  });
});
