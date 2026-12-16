/**
 * Phase 1 test suite: meeting OWNERSHIP.
 *
 * The security invariant of the whole API: a valid token must never be able to
 * observe or mutate another account's meeting. Foreign and nonexistent ids
 * must be indistinguishable (both 404), otherwise ids can be enumerated.
 */
const { app, connect, reset, disconnect, authedUser, meetingPayload } = require('./helpers');

beforeAll(connect);
beforeEach(reset);
afterAll(disconnect);

async function createFor(user, overrides) {
  const res = await user.post('/api/v1/meetings').send(meetingPayload(overrides));
  return res.body.data;
}

describe('meeting ownership', () => {
  test('user B cannot read user A meeting (404, not 403)', async () => {
    const alice = await authedUser();
    const bob = await authedUser();
    const aliceMeeting = await createFor(alice, { title: 'Alice secret sync' });

    const res = await bob.get(`/api/v1/meetings/${aliceMeeting.id}`);

    // 404 (not 403) so a foreign id looks exactly like a missing one.
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
    expect(JSON.stringify(res.body)).not.toContain('Alice secret sync');
  });

  test('user B cannot update user A meeting, and A data stays intact', async () => {
    const alice = await authedUser();
    const bob = await authedUser();
    const aliceMeeting = await createFor(alice, { title: 'Original title' });

    const res = await bob
      .patch(`/api/v1/meetings/${aliceMeeting.id}`)
      .send({ title: 'Hijacked' });

    expect(res.status).toBe(404);

    const check = await alice.get(`/api/v1/meetings/${aliceMeeting.id}`);
    expect(check.body.data.title).toBe('Original title'); // untouched
  });

  test('user B cannot delete user A meeting', async () => {
    const alice = await authedUser();
    const bob = await authedUser();
    const aliceMeeting = await createFor(alice);

    expect((await bob.delete(`/api/v1/meetings/${aliceMeeting.id}`)).status).toBe(404);

    const check = await alice.get(`/api/v1/meetings/${aliceMeeting.id}`);
    expect(check.status).toBe(200); // still there
  });

  test('user B cannot touch an action item inside user A meeting', async () => {
    const alice = await authedUser();
    const bob = await authedUser();
    const aliceMeeting = await createFor(alice);
    const item = await alice
      .post(`/api/v1/meetings/${aliceMeeting.id}/action-items`)
      .send({ task: 'Alice task' });

    const res = await bob
      .patch(`/api/v1/meetings/${aliceMeeting.id}/action-items/${item.body.data.id}`)
      .send({ completed: true, task: 'Bob edited this' });

    expect(res.status).toBe(404);

    const check = await alice.get(`/api/v1/meetings/${aliceMeeting.id}`);
    expect(check.body.data.actionItems[0].completed).toBe(false);
    expect(check.body.data.actionItems[0].task).toBe('Alice task');
  });

  test('the list endpoint only ever returns the caller meetings', async () => {
    const alice = await authedUser();
    const bob = await authedUser();
    await createFor(alice, { title: 'Only for Alice' });
    await createFor(alice, { title: 'Also only Alice' });
    await createFor(bob, { title: 'Bob private meeting' });

    const res = await bob.get('/api/v1/meetings?limit=100');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].title).toBe('Bob private meeting');
    expect(res.body.meta.total).toBe(1);
  });

  test('a token for a deleted user is rejected immediately', async () => {
    const alice = await authedUser();
    // Simulate account deletion/disable behind the scenes.
    const User = require('../src/models/User');
    await User.deleteMany({});

    const res = await alice.get('/api/v1/meetings');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('unauthorized');
  });

  test('the list response never contains another user fields', async () => {
    const alice = await authedUser();
    const bob = await authedUser();
    await createFor(alice, { title: 'Alice internal deck' });

    const res = await bob.get('/api/v1/meetings?limit=100');

    expect(res.body.data).toEqual([]);
    expect(JSON.stringify(res.body)).not.toContain('Alice internal deck');
    expect(JSON.stringify(res.body)).not.toContain(alice.user.email);
  });

  test('no token at all -> 401 on every meeting route', async () => {
    const request = require('supertest');
    const id = '64b000000000000000000000';

    const results = await Promise.all([
      request(app).get('/api/v1/meetings'),
      request(app).get(`/api/v1/meetings/${id}`),
      request(app).post('/api/v1/meetings').send(meetingPayload()),
      request(app).patch(`/api/v1/meetings/${id}`).send({ title: 'x' }),
      request(app).delete(`/api/v1/meetings/${id}`),
    ]);

    for (const res of results) expect(res.status).toBe(401);
  });
});
