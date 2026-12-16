/**
 * Phase 5 test suite: AI summaries.
 *
 * Proves:
 *   - the provider factory (stub default, cached, swappable)
 *   - the stub summariser actually extracts decisions/action items
 *   - OpenAI adapter REQUEST shape + error taxonomy via fake fetch (no network)
 *   - output schema validation (untrusted model output)
 *   - end to end: transcript -> queued summary -> persisted fields -> socket event
 *   - idempotency/force, manual action items preserved, failure leaves transcript
 */
const request = require('supertest');
const { io: ioClient } = require('socket.io-client');

const {
  app,
  connect,
  reset,
  disconnect,
  authedUser,
  meetingPayload,
  startServer,
  waitFor,
} = require('./helpers');
const {
  getSummarizer,
  resetSummarizer,
  setSummarizer,
  normalizeSummary,
  AIError,
} = require('../src/services/ai');
const { StubSummaryProvider } = require('../src/services/ai/stubProvider');
const { OpenAISummaryProvider } = require('../src/services/ai/openaiProvider');
const { CLIENT_EVENTS, SERVER_EVENTS } = require('../src/socket/events');

const TRANSCRIPT = [
  { speaker: 'Alex Morgan', timestamp: 0, text: 'We decided to lock the Q1 scope today.' },
  { speaker: 'Sam Rivera', timestamp: 5, text: 'I will own the socket streaming piece this sprint.' },
  { speaker: 'Priya Shah', timestamp: 10, text: 'Design handoff for the recording screen is done.' },
];

let harness;

beforeAll(async () => {
  await connect();
  harness = await startServer();
});
beforeEach(reset);
afterEach(() => resetSummarizer());
afterAll(async () => {
  if (harness) await harness.close();
  await disconnect();
});

/** Poll the API until `predicate(meeting)` is true. */
async function waitForMeeting(user, meetingId, predicate, timeout = 5000) {
  const started = Date.now();
  for (;;) {
    const res = await user.get(`/api/v1/meetings/${meetingId}`);
    if (res.status === 200 && predicate(res.body.data)) return res.body.data;
    if (Date.now() - started > timeout) throw new Error('waitForMeeting timed out');
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

function connectSocket(token) {
  const client = ioClient(`http://127.0.0.1:${harness.port}`, {
    auth: { token },
    reconnection: false,
    transports: ['websocket'],
    timeout: 4000,
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('connect timeout')), 4000);
    client.on('connect', () => {
      clearTimeout(timer);
      resolve(client);
    });
    client.on('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

const emitAck = (socket, event, ...args) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ack for ${event}`)), 4000);
    socket.emit(event, ...args, (res) => {
      clearTimeout(timer);
      resolve(res);
    });
  });

// --- 1. provider factory + stub ---------------------------------------------

describe('summary provider factory', () => {
  test('defaults to the offline stub and caches it', () => {
    const provider = getSummarizer();
    expect(provider).toBeInstanceOf(StubSummaryProvider);
    expect(provider.name).toBe('stub');
    expect(getSummarizer()).toBe(provider);
  });

  test('the stub extracts a summary, decisions and action items', async () => {
    const provider = new StubSummaryProvider();
    const result = await provider.summarize({
      meeting: { title: 'Quarterly planning' },
      transcript: TRANSCRIPT,
    });

    expect(result.summary).toContain('Quarterly planning');
    expect(result.keyPoints.length).toBeGreaterThan(0);
    expect(result.decisions.join(' ')).toContain('lock the Q1 scope');
    expect(result.actionItems[0]).toMatchObject({
      task: expect.stringContaining('socket streaming'),
      assignee: 'Sam Rivera',
    });
  });

  test('rejects an empty transcript with a typed error', async () => {
    await expect(new StubSummaryProvider().summarize({ transcript: [] })).rejects.toMatchObject({
      name: 'AIError',
      code: 'empty_transcript',
    });
  });
});

// --- 2. output validation ----------------------------------------------------

describe('normalizeSummary', () => {
  test('keeps valid fields and normalises strings/action items', () => {
    const result = normalizeSummary({
      summary: '  A useful summary.  ',
      keyPoints: [' one ', 'one', '', { text: 'two' }],
      decisions: [' ship it '],
      actionItems: ['send the notes', { task: 'book the room', assignee: 'Sam', dueDate: '2026-02-01' }],
    });

    expect(result.summary).toBe('A useful summary.');
    expect(result.keyPoints).toEqual(['one', 'two']); // deduped, blanks dropped
    expect(result.decisions).toEqual(['ship it']);
    expect(result.actionItems).toHaveLength(2);
    expect(result.actionItems[1].dueDate).toBeInstanceOf(Date);
  });

  test('synthesises a summary from key points when summary is missing', () => {
    const result = normalizeSummary({ keyPoints: ['alpha', 'beta'] });
    expect(result.summary).toBe('alpha beta');
  });

  test('rejects a completely empty result', () => {
    expect(() => normalizeSummary({})).toThrow(/empty summary/i);
    expect(() => normalizeSummary(null)).toThrow(AIError);
  });
});

// --- 3. OpenAI adapter (fake fetch, exact request) ---------------------------

describe('OpenAI summary adapter', () => {
  function withFetch(response) {
    const calls = [];
    const fetchImpl = async (url, options) => {
      calls.push({ url, options });
      if (response instanceof Error) throw response;
      return response;
    };
    const provider = new OpenAISummaryProvider({ apiKey: 'sk-test-key', fetchImpl });
    return { provider, calls };
  }

  const content = JSON.stringify({
    summary: 'We agreed on the roadmap.',
    keyPoints: ['Q1 scope locked'],
    decisions: ['Ship in March'],
    actionItems: [{ task: 'Send notes', assignee: 'Alex', dueDate: null }],
  });

  test('posts a JSON-mode chat request and returns the parsed object', async () => {
    const { provider, calls } = withFetch({
      ok: true,
      json: async () => ({ choices: [{ message: { content } }] }),
    });

    const result = await provider.summarize({
      meeting: { title: 'Planning' },
      transcript: TRANSCRIPT,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.openai.com/v1/chat/completions');
    expect(calls[0].options.method).toBe('POST');
    expect(calls[0].options.headers.Authorization).toBe('Bearer sk-test-key');
    expect(calls[0].options.headers['Content-Type']).toBe('application/json');

    const body = JSON.parse(calls[0].options.body);
    expect(body.model).toBe('gpt-4o-mini');
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.messages[1].content).toContain('socket streaming');
    expect(result.summary).toBe('We agreed on the roadmap.');
  });

  test('maps upstream, network, timeout and malformed responses to typed errors', async () => {
    await expect(
      withFetch({ ok: false, status: 500, json: async () => ({ error: { message: 'boom' } }) }).provider.summarize({
        transcript: TRANSCRIPT,
      })
    ).rejects.toMatchObject({ code: 'ai_upstream_error', status: 500 });

    await expect(
      withFetch(new Error('ECONNREFUSED')).provider.summarize({ transcript: TRANSCRIPT })
    ).rejects.toMatchObject({ code: 'ai_unreachable' });

    await expect(
      withFetch({ ok: true, json: async () => ({ choices: [{ message: { content: 'not json' } }] }) }).provider.summarize({
        transcript: TRANSCRIPT,
      })
    ).rejects.toMatchObject({ code: 'ai_bad_response' });

    const timeoutProvider = new OpenAISummaryProvider({
      apiKey: 'sk-test-key',
      timeoutMs: 20,
      fetchImpl: (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () =>
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
          );
        }),
    });
    await expect(timeoutProvider.summarize({ transcript: TRANSCRIPT })).rejects.toMatchObject({
      code: 'ai_timeout',
    });
  });

  test('a missing API key fails fast', () => {
    expect(() => new OpenAISummaryProvider({ apiKey: '' })).toThrow(/OPENAI_API_KEY/);
  });
});

// --- 4. end to end -----------------------------------------------------------

describe('summary pipeline', () => {
  async function createMeetingWithTranscript(user, overrides = {}) {
    const res = await user
      .post('/api/v1/meetings')
      .send(meetingPayload({ title: 'AI summary meeting', transcript: TRANSCRIPT, ...overrides }));
    expect(res.status).toBe(201);
    return res.body.data;
  }

  test('queues a summary, persists it and emits summary:completed', async () => {
    const user = await authedUser();
    const meeting = await createMeetingWithTranscript(user);

    const client = await connectSocket(user.token);
    const completedEvents = [];
    client.on(SERVER_EVENTS.SUMMARY_COMPLETED, (payload) => completedEvents.push(payload));
    expect((await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, meeting.id)).ok).toBe(true);

    const res = await user.post(`/api/v1/meetings/${meeting.id}/summary`).send({});
    expect(res.status).toBe(202);
    expect(res.body.data.queued).toBe(true);

    const updated = await waitForMeeting(user, meeting.id, (m) => m.summaryStatus === 'completed');
    expect(updated.summary).toContain('AI summary meeting');
    expect(updated.keyPoints.length).toBeGreaterThan(0);
    expect(updated.decisions.length).toBeGreaterThan(0);
    expect(updated.actionItems.some((item) => item.source === 'ai')).toBe(true);
    expect(updated.summaryProvider).toBe('stub');

    await waitFor(() => completedEvents.length === 1);
    expect(completedEvents[0]).toMatchObject({
      meetingId: meeting.id,
      provider: 'stub',
      summary: expect.any(String),
    });

    client.disconnect();
  });

  test('preserves manual action items and force-regenerates without duplicating AI items', async () => {
    const user = await authedUser();
    const meeting = await createMeetingWithTranscript(user);

    const manual = await user
      .post(`/api/v1/meetings/${meeting.id}/action-items`)
      .send({ task: 'Human follow-up' });
    expect(manual.status).toBe(201);

    await user.post(`/api/v1/meetings/${meeting.id}/summary`).send({});
    const first = await waitForMeeting(user, meeting.id, (m) => m.summaryStatus === 'completed');
    const firstAiCount = first.actionItems.filter((item) => item.source === 'ai').length;
    expect(firstAiCount).toBeGreaterThan(0);

    const conflict = await user.post(`/api/v1/meetings/${meeting.id}/summary`).send({});
    expect(conflict.status).toBe(409);

    // Make the regenerated output unmistakable (same transcript, new summary).
    setSummarizer({
      name: 'forced',
      summarize: async () => ({
        summary: 'forced summary',
        keyPoints: ['forced point'],
        decisions: [],
        actionItems: [{ task: 'AI follow-up' }],
      }),
    });

    const forced = await user
      .post(`/api/v1/meetings/${meeting.id}/summary`)
      .send({ force: true });
    expect(forced.status).toBe(202);

    const second = await waitForMeeting(
      user,
      meeting.id,
      (m) => m.summaryStatus === 'completed' && m.summary === 'forced summary'
    );

    expect(second.actionItems.filter((item) => item.source === 'ai')).toHaveLength(1);
    expect(second.actionItems.some((item) => item.task === 'Human follow-up')).toBe(true);
    expect(second.actionItems.some((item) => item.task === 'AI follow-up')).toBe(true);
  });

  test('rejects a summary request when there is no transcript', async () => {
    const user = await authedUser();
    const created = await user.post('/api/v1/meetings').send(meetingPayload({ transcript: [] }));
    const res = await user.post(`/api/v1/meetings/${created.body.data.id}/summary`).send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('bad_request');
  });

  test('a provider failure marks summaryStatus failed and keeps the transcript', async () => {
    setSummarizer({
      name: 'broken',
      summarize: async () => {
        throw new AIError('model exploded', { code: 'ai_upstream_error' });
      },
    });

    const user = await authedUser();
    const meeting = await createMeetingWithTranscript(user, { summary: '' });

    const res = await user.post(`/api/v1/meetings/${meeting.id}/summary`).send({});
    expect(res.status).toBe(202);

    const failed = await waitForMeeting(user, meeting.id, (m) => m.summaryStatus === 'failed');
    expect(failed.transcript).toHaveLength(TRANSCRIPT.length);
    expect(failed.status).toBe('completed');
    expect(failed.summary).toBe('');
  });
});
