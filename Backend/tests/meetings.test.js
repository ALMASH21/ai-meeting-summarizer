/**
 * Phase 1 test suite: meeting CRUD + nested action items.
 *
 * Covers: create, list (pagination/sort/filter), read, partial update with a
 * field whitelist, delete, and the full action-item lifecycle - plus the
 * request-validation contract for each of them.
 */
const {
  connect,
  reset,
  disconnect,
  authedUser,
  meetingPayload,
} = require('./helpers');

beforeAll(connect);
beforeEach(reset);
afterAll(disconnect);

describe('POST /api/v1/meetings', () => {
  test('creates a meeting owned by the caller', async () => {
    const user = await authedUser();
    const res = await user.post('/api/v1/meetings').send(meetingPayload());

    expect(res.status).toBe(201);
    expect(res.body.data.id).toEqual(expect.any(String));
    expect(res.body.data.title).toBe('Quarterly planning');
    expect(res.body.data.duration).toBe(2520); // seconds preserved
    expect(res.body.data.status).toBe('completed');
    expect(res.body.data.participants).toHaveLength(2);
    expect(res.body.data.actionItems).toEqual([]);
    expect(res.body.data.transcript).toEqual([]);
    expect(res.body.data.date).toBe('2026-01-15T10:00:00.000Z');
  });

  test('owner is always the caller, even when the body sends one', async () => {
    const user = await authedUser();
    const res = await user
      .post('/api/v1/meetings')
      .send(meetingPayload({ owner: '64b000000000000000000001' }));

    expect(res.status).toBe(201);
    // The client-supplied owner was ignored; ownership comes from the token.
    expect(String(res.body.data.owner)).toBe(user.user.id);
    expect(String(res.body.data.owner)).not.toBe('64b000000000000000000001');
  });

  test('requires authentication', async () => {
    const { app } = require('./helpers');
    const request = require('supertest');
    const res = await request(app).post('/api/v1/meetings').send(meetingPayload());
    expect(res.status).toBe(401);
  });

  test('rejects a missing title with validation details', async () => {
    const user = await authedUser();
    const res = await user.post('/api/v1/meetings').send({ duration: 60 });

    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain('body.title');
  });

  test('rejects an invalid duration', async () => {
    const user = await authedUser();
    const res = await user.post('/api/v1/meetings').send(meetingPayload({ duration: -5 }));

    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain('body.duration');
  });
});

describe('GET /api/v1/meetings', () => {
  test('returns the caller meetings newest-first with pagination meta', async () => {
    const user = await authedUser();
    for (let i = 1; i <= 3; i++) {
      await user
        .post('/api/v1/meetings')
        .send(meetingPayload({ title: `Meeting ${i}`, date: `2026-01-0${i}T10:00:00.000Z` }));
    }

    const res = await user.get('/api/v1/meetings?page=1&limit=2');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2, hasMore: true });
    expect(res.body.data[0].title).toBe('Meeting 3'); // newest first
    // list items must use the same wire shape as single-meeting reads:
    // `id` as a hex string, never Mongo's `_id`/`__v`.
    for (const item of res.body.data) {
      expect(item.id).toMatch(/^[a-f0-9]{24}$/);
      expect(item._id).toBeUndefined();
      expect(item.__v).toBeUndefined();
    }
  });

  test('sort=oldest reverses the order', async () => {
    const user = await authedUser();
    for (const d of ['2026-01-01T10:00:00.000Z', '2026-01-03T10:00:00.000Z']) {
      await user.post('/api/v1/meetings').send(meetingPayload({ date: d }));
    }

    const res = await user.get('/api/v1/meetings?sort=oldest');
    expect(res.body.data[0].date).toBe('2026-01-01T10:00:00.000Z');
  });

  test('status filter narrows the result set', async () => {
    const user = await authedUser();
    await user.post('/api/v1/meetings').send(meetingPayload({ status: 'completed' }));
    await user.post('/api/v1/meetings').send(meetingPayload({ status: 'processing' }));

    const res = await user.get('/api/v1/meetings?status=processing');
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].status).toBe('processing');
  });

  test('rejects out-of-range query params', async () => {
    const user = await authedUser();
    const res = await user.get('/api/v1/meetings?limit=999');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });
});

describe('GET/PATCH/DELETE /api/v1/meetings/:id', () => {
  test('reads a single meeting by id', async () => {
    const user = await authedUser();
    const created = await user.post('/api/v1/meetings').send(meetingPayload());

    const res = await user.get(`/api/v1/meetings/${created.body.data.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(created.body.data.id);
  });

  test('malformed id -> 400 validation error (not a 500 CastError)', async () => {
    const user = await authedUser();
    const res = await user.get('/api/v1/meetings/not-an-object-id');
    expect(res.status).toBe(400);
  });

  test('well-formed but unknown id -> 404', async () => {
    const user = await authedUser();
    const res = await user.get('/api/v1/meetings/64b000000000000000000000');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });

  test('partial update applies only whitelisted fields', async () => {
    const user = await authedUser();
    const created = await user.post('/api/v1/meetings').send(meetingPayload());

    const res = await user
      .patch(`/api/v1/meetings/${created.body.data.id}`)
      .send({ title: 'Renamed', notes: 'My notes', owner: '64b000000000000000000002' });

    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Renamed');
    expect(res.body.data.notes).toBe('My notes');
    expect(String(res.body.data.owner)).not.toBe('64b000000000000000000002'); // ignored
  });

  test('empty PATCH body -> 400', async () => {
    const user = await authedUser();
    const created = await user.post('/api/v1/meetings').send(meetingPayload());

    const res = await user.patch(`/api/v1/meetings/${created.body.data.id}`).send({});
    expect(res.status).toBe(400);
  });

  test('delete removes it and the next read is a 404', async () => {
    const user = await authedUser();
    const created = await user.post('/api/v1/meetings').send(meetingPayload());
    const id = created.body.data.id;

    expect((await user.delete(`/api/v1/meetings/${id}`)).status).toBe(200);
    expect((await user.get(`/api/v1/meetings/${id}`)).status).toBe(404);
    // Deleting twice is still a 404, not a crash.
    expect((await user.delete(`/api/v1/meetings/${id}`)).status).toBe(404);
  });
});

describe('action items', () => {
  async function createMeetingWithItem(user) {
    const meeting = await user.post('/api/v1/meetings').send(meetingPayload());
    const id = meeting.body.data.id;
    const item = await user
      .post(`/api/v1/meetings/${id}/action-items`)
      .send({ task: 'Send the recap', assignee: 'Sam Rivera', dueDate: '2026-01-20T00:00:00.000Z' });
    return { meetingId: id, itemId: item.body.data.id, itemRes: item };
  }

  test('creates an item with a generated id', async () => {
    const user = await authedUser();
    const { itemRes } = await createMeetingWithItem(user);

    expect(itemRes.status).toBe(201);
    expect(itemRes.body.data.id).toEqual(expect.any(String));
    expect(itemRes.body.data.completed).toBe(false);
    expect(itemRes.body.data.task).toBe('Send the recap');
  });

  test('toggles completion with a boolean-only patch', async () => {
    const user = await authedUser();
    const { meetingId, itemId } = await createMeetingWithItem(user);

    const res = await user
      .patch(`/api/v1/meetings/${meetingId}/action-items/${itemId}`)
      .send({ completed: true });

    expect(res.status).toBe(200);
    expect(res.body.data.completed).toBe(true);

    const meeting = await user.get(`/api/v1/meetings/${meetingId}`);
    expect(meeting.body.data.actionItems[0].completed).toBe(true);
  });

  test('edits task/assignee/dueDate', async () => {
    const user = await authedUser();
    const { meetingId, itemId } = await createMeetingWithItem(user);

    const res = await user
      .patch(`/api/v1/meetings/${meetingId}/action-items/${itemId}`)
      .send({ task: 'Send the recap by Friday', assignee: 'Alex Morgan', dueDate: null });

    expect(res.status).toBe(200);
    expect(res.body.data.task).toBe('Send the recap by Friday');
    expect(res.body.data.dueDate).toBeNull();
  });

  test('deletes an item', async () => {
    const user = await authedUser();
    const { meetingId, itemId } = await createMeetingWithItem(user);

    expect((await user.delete(`/api/v1/meetings/${meetingId}/action-items/${itemId}`)).status)
      .toBe(200);

    const meeting = await user.get(`/api/v1/meetings/${meetingId}`);
    expect(meeting.body.data.actionItems).toHaveLength(0);
  });

  test('unknown item id -> 404', async () => {
    const user = await authedUser();
    const { meetingId } = await createMeetingWithItem(user);

    const res = await user
      .patch(`/api/v1/meetings/${meetingId}/action-items/64b000000000000000000000`)
      .send({ completed: true });

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Action item not found');
  });

  test('creating an item without a task -> 400', async () => {
    const user = await authedUser();
    const meeting = await user.post('/api/v1/meetings').send(meetingPayload());

    const res = await user
      .post(`/api/v1/meetings/${meeting.body.data.id}/action-items`)
      .send({ assignee: 'Sam' });

    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain('body.task');
  });
});
