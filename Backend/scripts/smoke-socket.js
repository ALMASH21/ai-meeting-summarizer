/**
 * End-to-end smoke test for the realtime layer against a RUNNING server.
 *
 * Usage:
 *   npm run dev                 # in one terminal
 *   node scripts/smoke-socket.js  # in another
 *
 * What it proves outside Jest:
 *   server.js really attaches Socket.IO to the HTTP server, and the whole
 *   pipeline (REST register -> create -> socket join -> stream -> stop ->
 *   transcript persisted -> readable over REST) works on a real MongoDB.
 */
const { io } = require('socket.io-client');

const BASE = process.env.BASE_URL || 'http://localhost:5000';
const ok = (label) => console.log(`  [ok] ${label}`);
const fail = (label, extra) => {
  console.error(`  [FAIL] ${label}`, extra ?? '');
  process.exit(1);
};

async function post(path, body, token) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${JSON.stringify(json)}`);
  return json.data;
}

const emitAck = (socket, event, ...args) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ack for ${event}`)), 5000);
    socket.emit(event, ...args, (res) => {
      clearTimeout(timer);
      resolve(res);
    });
  });

async function main() {
  console.log('1. REST: register + create meeting');
  const stamp = Date.now();
  const { token } = await post('/api/v1/auth/register', {
    name: 'Socket Smoke',
    email: `smoke${stamp}@meetly.test`,
    password: 'supersecret1',
  });
  const meeting = await post('/api/v1/meetings', { title: 'Realtime smoke' }, token);
  ok(`meeting ${meeting.id}`);

  console.log('2. socket connect (with token)');
  const socket = io(BASE, { auth: { token }, reconnection: false, timeout: 5000 });
  await new Promise((resolve, reject) => {
    socket.on('connect', resolve);
    socket.on('connect_error', (err) => reject(err));
  });
  ok(`connected as ${socket.id}`);

  const events = {};
  for (const name of [
    'meeting:status',
    'transcription:partial',
    'transcription:final',
    'processing:started',
    'processing:completed',
    'processing:failed',
    'summary:started',
    'summary:completed',
    'summary:failed',
  ]) {
    events[name] = [];
    socket.on(name, (payload) => events[name].push(payload));
  }

  console.log('3. join + record + stream');
  const join = await emitAck(socket, 'meeting:join', meeting.id);
  if (!join.ok) fail('join', join);
  ok('joined room');

  const start = await emitAck(socket, 'recording:start');
  if (!start.ok) fail('start', start);
  ok('recording');

  for (let seq = 0; seq < 4; seq++) {
    const ack = await emitAck(socket, 'audio:chunk', {
      seq,
      mime: 'audio/webm',
      data: Buffer.alloc(4096, 3).toString('base64'),
    });
    if (!ack.ok) fail(`chunk ${seq}`, ack);
  }
  ok('4 audio chunks accepted');

  const bad = await emitAck(socket, 'audio:chunk', {
    seq: 99,
    mime: 'application/x-msdownload',
    data: Buffer.from('MZ').toString('base64'),
  });
  if (bad.ok || bad.error.code !== 'invalid_audio_type') fail('mime rejection', bad);
  ok('malicious mime rejected: invalid_audio_type');

  const stop = await emitAck(socket, 'recording:stop');
  if (!stop.ok) fail('stop', stop);
  if (!stop.data.queued) fail('stop was not queued', stop);
  ok(`stopped and queued (job ${stop.data.jobId})`);

  console.log('4. events received');
  const waitFor = async (fn) => {
    const t = Date.now();
    while (!fn()) {
      if (Date.now() - t > 5000) return false;
      await new Promise((r) => setTimeout(r, 25));
    }
    return true;
  };

  if (!(await waitFor(() => events['processing:completed'].length === 1))) {
    fail('processing:completed never arrived', events);
  }
  if (!(await waitFor(() => events['summary:completed'].length === 1))) {
    fail('summary:completed never arrived', events);
  }
  ok(`transcription:partial x${events['transcription:partial'].length}, final x${events['transcription:final'].length}`);
  ok(`status: ${events['meeting:status'].map((e) => e.status).join(' -> ')}`);
  ok('processing:started + processing:completed + summary:completed received');

  console.log('5. REST: transcript + summary are durable');
  const res = await fetch(`${BASE}/api/v1/meetings/${meeting.id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await res.json();
  if (body.data.transcript.length !== 2) fail('transcript length', body.data);
  if (body.data.status !== 'completed') fail('status', body.data);
  if (body.data.summaryStatus !== 'completed') fail('summary status', body.data);
  ok(
    `transcript lines=${body.data.transcript.length}, summary=${body.data.summaryStatus}, status=${body.data.status}`
  );

  socket.disconnect();
  console.log('\nSMOKE TEST PASSED');
}

main().catch((err) => fail(err.message, err));
