/**
 * Phase 6 test suite: search, exports and the storage adapter.
 */
const request = require('supertest');
const { app, connect, reset, disconnect, authedUser, meetingPayload } = require('./helpers');
const { getStorage } = require('../src/services/storage');
const { saveAudio, readAudio, deleteAudio } = require('../src/utils/audioStore');

beforeAll(connect);
beforeEach(reset);
afterAll(disconnect);

async function createMeeting(user, overrides = {}) {
  const res = await user.post('/api/v1/meetings').send(meetingPayload(overrides));
  expect(res.status).toBe(201);
  return res.body.data;
}

// --- 1. search ---------------------------------------------------------------

describe('GET /meetings/search', () => {
  test('finds owner-scoped matches and never leaks another account', async () => {
    const alice = await authedUser();
    const bob = await authedUser();

    await createMeeting(alice, {
      title: 'Q1 roadmap planning',
      summary: 'We discussed the roadmap for Q1.',
    });
    await createMeeting(alice, { title: 'Team lunch', summary: 'No agenda.' });
    await createMeeting(bob, {
      title: 'Secret roadmap',
      summary: 'Bob private roadmap notes.',
    });

    const res = await alice.get('/api/v1/meetings/search?q=roadmap');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].title).toBe('Q1 roadmap planning');
    expect(res.body.meta).toMatchObject({ query: 'roadmap', total: 1 });
    expect(res.body.meta.mode).toMatch(/text|regex/);
    // search results must carry `id` (not `_id`) so clients can open the meeting.
    expect(res.body.data[0].id).toMatch(/^[a-f0-9]{24}$/);
    expect(res.body.data[0]._id).toBeUndefined();
  });

  test('returns an empty page for a term with no matches', async () => {
    const user = await authedUser();
    await createMeeting(user, { title: 'Budget review' });

    const res = await user.get('/api/v1/meetings/search?q=zzzz-not-there');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.total).toBe(0);
  });

  test('requires a query string', async () => {
    const user = await authedUser();
    const res = await user.get('/api/v1/meetings/search');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });

  test('applies pagination metadata', async () => {
    const user = await authedUser();
    await createMeeting(user, { title: 'Roadmap one' });
    await createMeeting(user, { title: 'Roadmap two' });

    const res = await user.get('/api/v1/meetings/search?q=roadmap&limit=1');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta).toMatchObject({ total: 2, limit: 1, totalPages: 2, hasMore: true });
  });
});

// --- 2. exports --------------------------------------------------------------

describe('GET /meetings/:id/export', () => {
  async function richMeeting(user) {
    const meeting = await createMeeting(user, {
      title: 'Exportable planning',
      summary: 'The team agreed on the roadmap.',
      keyPoints: ['Q1 scope locked', 'Hiring paused'],
      decisions: ['Ship in March'],
      notes: 'Bring the deck next time.',
      transcript: [
        { speaker: 'Alex Morgan', timestamp: 0, text: 'Let us start.' },
        { speaker: 'Sam Rivera', timestamp: 65, text: 'The API is on track.' },
      ],
    });

    await user
      .post(`/api/v1/meetings/${meeting.id}/action-items`)
      .send({ task: 'Send the deck', assignee: 'Alex Morgan' });

    return meeting;
  }

  test('markdown export has the expected sections and download headers', async () => {
    const user = await authedUser();
    const meeting = await richMeeting(user);

    const res = await user.get(`/api/v1/meetings/${meeting.id}/export?format=md`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/markdown');
    expect(res.headers['content-disposition']).toContain('attachment;');
    expect(res.headers['content-disposition']).toContain('.md');
    expect(res.text).toContain('# Exportable planning');
    expect(res.text).toContain('## Summary');
    expect(res.text).toContain('## Key points');
    expect(res.text).toContain('## Decisions');
    expect(res.text).toContain('## Action items');
    expect(res.text).toContain('Send the deck');
    expect(res.text).toContain('**[01:05] Sam Rivera:**');
  });

  test('txt and json exports are served with the right content types', async () => {
    const user = await authedUser();
    const meeting = await richMeeting(user);

    const txt = await user.get(`/api/v1/meetings/${meeting.id}/export?format=txt`);
    expect(txt.status).toBe(200);
    expect(txt.headers['content-type']).toContain('text/plain');
    expect(txt.text).not.toContain('# Exportable planning');
    expect(txt.text).toContain('Exportable planning');

    const json = await user.get(`/api/v1/meetings/${meeting.id}/export?format=json`);
    expect(json.status).toBe(200);
    expect(json.headers['content-type']).toContain('application/json');
    const parsed = JSON.parse(json.text);
    expect(parsed).toMatchObject({
      id: meeting.id,
      title: 'Exportable planning',
      status: 'completed',
    });
    expect(parsed.transcript).toHaveLength(2);
  });

  test('rejects an unsupported format and foreign/unknown meetings', async () => {
    const alice = await authedUser();
    const bob = await authedUser();
    const meeting = await richMeeting(alice);

    const badFormat = await alice.get(`/api/v1/meetings/${meeting.id}/export?format=pdf`);
    expect(badFormat.status).toBe(400);

    const foreign = await bob.get(`/api/v1/meetings/${meeting.id}/export?format=md`);
    expect(foreign.status).toBe(404);

    const unknown = await alice.get('/api/v1/meetings/64b000000000000000000000/export');
    expect(unknown.status).toBe(404);
  });
});

// --- 3. storage adapter ------------------------------------------------------

describe('storage adapter', () => {
  test('local driver saves, reads and removes a buffer', async () => {
    const storage = getStorage();
    expect(storage.name).toBe('local');

    const saved = await storage.save(Buffer.from('storage-bytes'), 'audio/test-buffer.bin');
    expect(saved).toMatchObject({ key: 'audio/test-buffer.bin', bytes: 13 });

    expect((await storage.read('audio/test-buffer.bin')).toString()).toBe('storage-bytes');
    expect(await storage.exists('audio/test-buffer.bin')).toBe(true);

    await storage.remove('audio/test-buffer.bin');
    expect(await storage.exists('audio/test-buffer.bin')).toBe(false);
  });

  test('rejects path traversal keys', async () => {
    const storage = getStorage();
    await expect(storage.save(Buffer.from('x'), '../escape.bin')).rejects.toThrow(/Invalid storage key/);
  });

  test('saveAudio/readAudio/deleteAudio round-trip a recording', async () => {
    const stored = await saveAudio(Buffer.from('recording-bytes'), {
      meetingId: '64b000000000000000000000',
      mime: 'audio/webm',
    });

    expect(stored.key).toMatch(/^audio\/64b000000000000000000000-.*\.webm$/);
    expect((await readAudio(stored.key)).toString()).toBe('recording-bytes');

    await deleteAudio(stored.key);
    await expect(readAudio(stored.key)).rejects.toThrow();
  });
});
