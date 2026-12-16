/**
 * Phase 2 test suite: Socket.IO.
 *
 * Covers the two security requirements of the phase - socket AUTHENTICATION
 * and meeting OWNERSHIP - plus the recording state machine, audio validation
 * and transcript persistence.
 *
 * Everything runs against a real HTTP + Socket.IO server on an ephemeral port
 * with a real (in-memory) MongoDB, so no part of the pipeline is mocked.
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
} = require('./helpers');
const { CLIENT_EVENTS, SERVER_EVENTS, ERROR_CODES } = require('../src/socket/events');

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

// --- helpers ---------------------------------------------------------------

/** Connect a socket client; rejects on `connect_error`. */
function connectSocket(token) {
  const client = ioClient(`http://127.0.0.1:${harness.port}`, {
    auth: token ? { token } : {},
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

/** emit with an ack, guarded by a timeout so a test can never hang. */
function emitAck(client, event, ...args) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ack for ${event}`)), 4000);
    client.emit(event, ...args, (res) => {
      clearTimeout(timer);
      resolve(res);
    });
  });
}

/** Record every emission of `name` for later assertions. */
function collect(client, name) {
  const events = [];
  client.on(name, (payload) => events.push(payload));
  return events;
}

/** Poll until `predicate` is true (async emissions need a little slack). */
async function waitFor(predicate, timeout = 4000) {
  const started = Date.now();
  for (;;) {
    if (predicate()) return;
    if (Date.now() - started > timeout) throw new Error('waitFor timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
}

/**
 * A valid MediaRecorder-like slice: base64 of N raw bytes.
 * The default (4096) means 4 chunks = 16384 bytes = exactly 2 segments of the
 * stub provider (8192 bytes each), so streaming previews and the final
 * transcript line counts match.
 */
function chunk(seq, bytes = 4096) {
  return {
    seq,
    mime: 'audio/webm;codecs=opus',
    data: Buffer.from(Buffer.alloc(bytes, 7)).toString('base64'),
  };
}

async function createMeeting(user, overrides) {
  const res = await user.post('/api/v1/meetings').send(meetingPayload(overrides));
  return res.body.data;
}

// --- 1. socket authentication ----------------------------------------------

describe('socket authentication', () => {
  test('handshake without a token is rejected', async () => {
    await expect(connectSocket('')).rejects.toThrow(/Authentication required/);
  });

  test('handshake with a garbage token is rejected', async () => {
    await expect(connectSocket('not.a.jwt')).rejects.toThrow(/Invalid or expired token/);
  });

  test('handshake with a token signed by another secret is rejected', async () => {
    const jwt = require('jsonwebtoken');
    const forged = jwt.sign({ sub: '64b000000000000000000000' }, 'attacker-secret');
    await expect(connectSocket(forged)).rejects.toThrow(/Invalid or expired token/);
  });

  test('a token for a deleted user is rejected', async () => {
    const user = await authedUser();
    const User = require('../src/models/User');
    await User.deleteMany({});

    await expect(connectSocket(user.token)).rejects.toThrow(/Account no longer exists/);
  });

  test('a valid token connects', async () => {
    const user = await authedUser();
    const client = await connectSocket(user.token);
    expect(client.connected).toBe(true);
    client.disconnect();
  });
});

// --- 2. meeting ownership ----------------------------------------------------

describe('socket meeting ownership', () => {
  test('joining a foreign meeting fails with not_found (same as missing)', async () => {
    const alice = await authedUser();
    const bob = await authedUser();
    const aliceMeeting = await createMeeting(alice, { title: 'Alice private sync' });

    const client = await connectSocket(bob.token);
    const res = await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, aliceMeeting.id);

    expect(res.ok).toBe(false);
    // Identical code to "does not exist" - no way to probe another account.
    expect(res.error.code).toBe(ERROR_CODES.NOT_FOUND);
    expect(res.error.message).toBe('Meeting not found');
    client.disconnect();
  });

  test('a malformed meeting id fails with bad_request', async () => {
    const user = await authedUser();
    const client = await connectSocket(user.token);

    const res = await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, 'not-an-id');
    expect(res.ok).toBe(false);
    expect(res.error.code).toBe(ERROR_CODES.BAD_REQUEST);
    client.disconnect();
  });

  test('the owner can join their own meeting', async () => {
    const user = await authedUser();
    const meeting = await createMeeting(user);

    const client = await connectSocket(user.token);
    const statuses = collect(client, SERVER_EVENTS.MEETING_STATUS);

    const res = await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, meeting.id);

    expect(res.ok).toBe(true);
    expect(res.data.meetingId).toBe(meeting.id);
    expect(res.data.state).toBe('idle');
    await waitFor(() => statuses.some((s) => s.status === 'idle'));
    client.disconnect();
  });

  test('joining twice is idempotent', async () => {
    const user = await authedUser();
    const meeting = await createMeeting(user);

    const client = await connectSocket(user.token);
    const first = await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, meeting.id);
    const second = await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, meeting.id);

    expect(first.ok && second.ok).toBe(true);
    expect(second.data.alreadyJoined).toBe(true);
    client.disconnect();
  });

  test('audio before joining is refused', async () => {
    const user = await authedUser();
    const client = await connectSocket(user.token);

    const res = await emitAck(client, CLIENT_EVENTS.AUDIO_CHUNK, chunk(0));

    expect(res.ok).toBe(false);
    expect(res.error.code).toBe(ERROR_CODES.INVALID_STATE);
    client.disconnect();
  });
});

// --- 3. recording state machine + audio validation --------------------------

describe('recording session', () => {
  async function joinedClient(user, meeting) {
    const client = await connectSocket(user.token);
    const res = await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, meeting.id);
    if (!res.ok) throw new Error(`join failed: ${JSON.stringify(res)}`);
    return client;
  }

  test('start -> pause -> resume -> stop follows the state machine', async () => {
    const user = await authedUser();
    const meeting = await createMeeting(user);
    const client = await joinedClient(user, meeting);

    const statuses = collect(client, SERVER_EVENTS.MEETING_STATUS);
    expect((await emitAck(client, CLIENT_EVENTS.RECORDING_PAUSE)).ok).toBe(false); // idle -> paused illegal
    expect((await emitAck(client, CLIENT_EVENTS.RECORDING_START)).data.state).toBe('recording');
    expect((await emitAck(client, CLIENT_EVENTS.RECORDING_PAUSE)).data.state).toBe('paused');
    expect((await emitAck(client, CLIENT_EVENTS.RECORDING_RESUME)).data.state).toBe('recording');

    // Phase 4: stop queues the job; completion arrives asynchronously.
    const stop = await emitAck(client, CLIENT_EVENTS.RECORDING_STOP);
    expect(stop.data.state).toBe('processing');
    expect(stop.data.queued).toBe(true);
    await waitFor(() => statuses.some((s) => s.status === 'completed'));
    expect((await emitAck(client, CLIENT_EVENTS.RECORDING_START)).ok).toBe(false); // terminal
    client.disconnect();
  });

  test('rejects an unsupported audio type', async () => {
    const user = await authedUser();
    const meeting = await createMeeting(user);
    const client = await joinedClient(user, meeting);
    await emitAck(client, CLIENT_EVENTS.RECORDING_START);

    const res = await emitAck(client, CLIENT_EVENTS.AUDIO_CHUNK, {
      seq: 0,
      mime: 'application/x-msdownload', // executable, not audio
      data: Buffer.from('MZ').toString('base64'),
    });

    expect(res.ok).toBe(false);
    expect(res.error.code).toBe(ERROR_CODES.INVALID_AUDIO_TYPE);
    client.disconnect();
  });

  test('rejects an oversized chunk', async () => {
    const user = await authedUser();
    const meeting = await createMeeting(user);
    const client = await joinedClient(user, meeting);
    await emitAck(client, CLIENT_EVENTS.RECORDING_START);

    const res = await emitAck(client, CLIENT_EVENTS.AUDIO_CHUNK, {
      seq: 0,
      mime: 'audio/webm',
      data: Buffer.alloc(600 * 1024, 1).toString('base64'), // > 512KB cap
    });

    expect(res.ok).toBe(false);
    expect(res.error.code).toBe(ERROR_CODES.AUDIO_TOO_LARGE);
    client.disconnect();
  });

  test('rejects malformed payloads (missing/invalid seq, broken base64)', async () => {
    const user = await authedUser();
    const meeting = await createMeeting(user);
    const client = await joinedClient(user, meeting);
    await emitAck(client, CLIENT_EVENTS.RECORDING_START);

    const noSeq = await emitAck(client, CLIENT_EVENTS.AUDIO_CHUNK, { mime: 'audio/wav', data: 'AAAA' });
    const badB64 = await emitAck(client, CLIENT_EVENTS.AUDIO_CHUNK, {
      seq: 0,
      mime: 'audio/wav',
      data: 'not base64!!',
    });

    expect(noSeq.ok).toBe(false);
    expect(badB64.ok).toBe(false);
    expect(badB64.error.code).toBe(ERROR_CODES.BAD_REQUEST);
    client.disconnect();
  });
});

// --- 4. end-to-end recording pipeline ----------------------------------------

describe('recording pipeline (stream -> transcribe -> persist)', () => {
  test('emits transcription, processing events and persists the transcript', async () => {
    const user = await authedUser();
    const meeting = await createMeeting(user, { title: 'Socket pipeline' });

    const client = await connectSocket(user.token);
    const partials = collect(client, SERVER_EVENTS.TRANSCRIPTION_PARTIAL);
    const speakers = collect(client, SERVER_EVENTS.SPEAKER_DETECTED);
    const finals = collect(client, SERVER_EVENTS.TRANSCRIPTION_FINAL);
    const started = collect(client, SERVER_EVENTS.PROCESSING_STARTED);
    const completed = collect(client, SERVER_EVENTS.PROCESSING_COMPLETED);
    const failed = collect(client, SERVER_EVENTS.PROCESSING_FAILED);
    const statuses = collect(client, SERVER_EVENTS.MEETING_STATUS);

    expect((await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, meeting.id)).ok).toBe(true);
    expect((await emitAck(client, CLIENT_EVENTS.RECORDING_START)).ok).toBe(true);

    // 4 chunks -> 2 transcript lines (one line per 2 accepted chunks)
    for (let seq = 0; seq < 4; seq++) {
      const ack = await emitAck(client, CLIENT_EVENTS.AUDIO_CHUNK, chunk(seq));
      expect(ack.ok).toBe(true);
      expect(ack.data.accepted).toBe(true);
    }

    await waitFor(() => partials.length >= 2);
    expect(partials[0]).toMatchObject({ meetingId: meeting.id, isFinal: false });
    expect(partials[0].speaker).toEqual(expect.any(String));
    expect(partials[0].timestamp).toEqual(expect.any(Number));
    // First line introduces a speaker -> a speaker:detected event must fire.
    expect(speakers[0]).toMatchObject({ meetingId: meeting.id });
    expect(speakers[0].confidence).toEqual(expect.any(Number));

    const stopRes = await emitAck(client, CLIENT_EVENTS.RECORDING_STOP);
    expect(stopRes.ok).toBe(true);
    expect(stopRes.data.queued).toBe(true);
    expect(stopRes.data.audioSaved).toBe(true);

    await waitFor(() => completed.length === 1);
    expect(failed).toHaveLength(0);
    expect(started).toHaveLength(1);
    expect(finals[0].lines).toHaveLength(2);

    // Status went idle -> recording -> processing -> completed (in order).
    const sequence = statuses.map((s) => s.status);
    expect(sequence).toEqual(['idle', 'recording', 'processing', 'completed']);

    // The transcript is durable: REST now returns it.
    const res = await request(app)
      .get(`/api/v1/meetings/${meeting.id}`)
      .set('Authorization', `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('completed');
    expect(res.body.data.transcript).toHaveLength(2);
    expect(res.body.data.transcript[0]).toMatchObject({
      id: expect.any(String),
      speaker: expect.any(String),
      text: expect.any(String),
      timestamp: expect.any(Number),
    });

    client.disconnect();
  });

  test('a second socket in the same room sees the same status events', async () => {
    const user = await authedUser();
    const meeting = await createMeeting(user);

    const host = await connectSocket(user.token);
    const guest = await connectSocket(user.token);
    await emitAck(host, CLIENT_EVENTS.MEETING_JOIN, meeting.id);
    await emitAck(guest, CLIENT_EVENTS.MEETING_JOIN, meeting.id);

    const guestStatuses = collect(guest, SERVER_EVENTS.MEETING_STATUS);
    await emitAck(host, CLIENT_EVENTS.RECORDING_START);

    await waitFor(() => guestStatuses.some((s) => s.status === 'recording'));
    host.disconnect();
    guest.disconnect();
  });

  test('disconnect removes the socket from the meeting room', async () => {
    const user = await authedUser();
    const meeting = await createMeeting(user);
    const room = `meeting:${meeting.id}`;

    const client = await connectSocket(user.token);
    await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, meeting.id);

    const roomSize = () => harness.io.of('/').adapter.rooms.get(room)?.size || 0;
    expect(roomSize()).toBe(1);

    client.disconnect();
    await waitFor(() => roomSize() === 0);
  });

  test('meeting:leave exits the room but keeps the connection usable', async () => {
    const user = await authedUser();
    const meeting = await createMeeting(user);
    const room = `meeting:${meeting.id}`;

    const client = await connectSocket(user.token);
    await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, meeting.id);
    const left = await emitAck(client, CLIENT_EVENTS.MEETING_LEAVE);

    expect(left.data.left).toBe(true);
    await waitFor(() => (harness.io.of('/').adapter.rooms.get(room)?.size || 0) === 0);

    // Re-join still works after leaving.
    const rejoined = await emitAck(client, CLIENT_EVENTS.MEETING_JOIN, meeting.id);
    expect(rejoined.ok).toBe(true);
    client.disconnect();
  });
});
