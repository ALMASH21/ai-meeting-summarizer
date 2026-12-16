/**
 * Socket.IO server: rooms, state machine, audio intake, transcript save.
 *
 * Design notes
 * ------------
 * 1. OWNERSHIP IS CHECKED ON EVERY JOIN, not once at handshake time: the
 *    handshake proves WHO you are, `resolveMeeting` proves WHAT you may touch.
 *    The lookup uses the same repository filter as the REST API
 *    ({ _id, owner }), so a foreign meeting id answers `not_found` - the same
 *    code as a meeting that does not exist. Nothing about another user's
 *    meeting is observable.
 *
 * 2. Room per meeting: `meeting:<id>`. Joining twice is idempotent; joining a
 *    second meeting leaves the first; socket.io drops the socket from every
 *    room automatically on disconnect.
 *
 * 3. Session state machine (socket.data.session.state):
 *      idle -> recording -> paused -> recording -> processing -> completed
 *      any state -> failed (persistence error)
 *    Illegal transitions are rejected with `invalid_state` instead of silently
 *    corrupting the session.
 *
 * 4. Every handler acknowledges: ack({ok:true,data}) or ack({ok:false,error}).
 *    Nothing can hang on the client side waiting for a missing response.
 *
 * 5. Abuse limits: a sliding window caps chunks/second per socket and a byte
 *    budget caps the whole session, so a malicious client cannot exhaust the
 *    heap before Phase 4 moves audio to durable storage.
 */
const crypto = require('node:crypto');
const { Server } = require('socket.io');
const config = require('../config/env');
const logger = require('../utils/logger');
const meetingRepository = require('../repositories/meetingRepository');
const meetingService = require('../services/meetingService');
const { AppError, BadRequestError, NotFoundError } = require('../utils/errors');
const { CLIENT_EVENTS, SERVER_EVENTS, ERROR_CODES } = require('./events');
const { socketAuth } = require('./socketAuth');
const { validateChunk, assembleAudio } = require('./audio');
const { SessionTranscriber } = require('./transcriber');
const { saveAudio } = require('../utils/audioStore');
const { enqueue } = require('../services/queue');
const { JOB_TYPES, jobIdFor } = require('../services/queue/jobTypes');
const { subscribe } = require('../services/realtime');

/** Sliding window throttle for audio chunks (per socket). */
const RATE_WINDOW_MS = 10_000;
const MAX_CHUNKS_PER_WINDOW = 120;
/**
 * Total audio one recording session may upload. Sourced from config so the
 * budget always stays at or below what the transcription engine accepts
 * (OpenAI: 25MB) - failing an upload early beats failing a transcription late.
 */
const MAX_SESSION_BYTES = config.stt.maxAudioBytes;

const roomName = (meetingId) => `meeting:${meetingId}`;

/** State transitions the socket layer accepts (see header comment). */
const ALLOWED_TRANSITIONS = {
  idle: ['recording'],
  recording: ['paused', 'processing'],
  paused: ['recording', 'processing'],
  processing: ['completed', 'failed'],
  completed: [],
  failed: [],
};

function createSocketServer(httpServer) {
  const io = new Server(httpServer, {
    // 1MB - enough for a validated chunk (<=512KB base64) plus framing.
    maxHttpBufferSize: 1_000_000,
    cors: {
      origin: config.cors.origin, // '*' in dev, allowlist (fails closed) in prod
      credentials: config.cors.credentials,
      methods: ['GET', 'POST'],
    },
    // Reuse the HTTP ping interval defaults; they survive reverse proxies.
    pingInterval: 25_000,
    pingTimeout: 20_000,
  });

  io.use(socketAuth); // <- unauthenticated sockets never reach a handler

  // Background workers (same process or a separate one) publish through the
  // realtime bus; this is the single place that turns those events into room
  // broadcasts. Unsubscribe when the server closes so tests don't leak.
  const unsubscribeRealtime = subscribe(({ meetingId, event, payload }) => {
    if (!meetingId) return;
    io.to(roomName(meetingId)).emit(event, payload);
  });
  io.on('close', unsubscribeRealtime);

  io.on('connection', (socket) => {
    const user = socket.data.user;

    // Per-socket session state (fresh object per connection).
    const session = {
      meetingId: null,
      state: 'idle',
      transcriber: null,
      audio: [], // [{ seq, bytes }] accepted chunks of the current session
      mime: null, // container announced with the first chunk
      bytes: 0,
      chunksInWindow: 0,
      windowStartedAt: Date.now(),
    };
    socket.data.session = session;

    // --- small helpers -----------------------------------------------------

    const ackOk = (ack, data) => {
      if (typeof ack === 'function') ack({ ok: true, data });
    };

    const ackErr = (ack, code, message) => {
      if (typeof ack === 'function') ack({ ok: false, error: { code, message } });
      else socket.emit(SERVER_EVENTS.ERROR, { code, message });
    };

    /**
     * Ownership gate. Returns the meeting or throws an AppError.
     *   malformed id  -> bad_request   (same as the REST validator)
     *   foreign / missing / deleted id -> not_found (identical, so a client
     *                   can never distinguish "not mine" from "does not exist")
     */
    async function resolveMeeting(meetingId) {
      if (typeof meetingId !== 'string' || !meetingId.trim()) {
        throw new BadRequestError('meetingId is required');
      }
      if (!meetingRepository.isValidId(meetingId)) {
        throw new BadRequestError('Invalid meeting id');
      }
      const meeting = await meetingRepository.findById(user.id, meetingId);
      if (!meeting) throw new NotFoundError('Meeting not found');
      return meeting;
    }

    /** Guard: only act when a meeting is joined AND state matches. */
    function requireState(...states) {
      if (!session.meetingId) {
        throw new AppError('Join a meeting first', 400, ERROR_CODES.INVALID_STATE);
      }
      if (!states.includes(session.state)) {
        throw new AppError(
          `Invalid session state: expected ${states.join(' or ')}, actual ${session.state}`,
          400,
          ERROR_CODES.INVALID_STATE
        );
      }
    }

    /** Transition + broadcast the authoritative status to the whole room. */
    function setState(next) {
      const allowed = ALLOWED_TRANSITIONS[session.state] || [];
      if (!allowed.includes(next)) {
        throw new AppError(
          `Cannot move from ${session.state} to ${next}`,
          400,
          ERROR_CODES.INVALID_STATE
        );
      }
      session.state = next;
      io.to(roomName(session.meetingId)).emit(SERVER_EVENTS.MEETING_STATUS, {
        meetingId: session.meetingId,
        status: next,
      });
      return next;
    }

    /** Per-socket throttle: resets every RATE_WINDOW_MS. */
    function checkRateLimit() {
      const now = Date.now();
      if (now - session.windowStartedAt > RATE_WINDOW_MS) {
        session.windowStartedAt = now;
        session.chunksInWindow = 0;
      }
      session.chunksInWindow += 1;
      if (session.chunksInWindow > MAX_CHUNKS_PER_WINDOW) {
        throw new AppError(
          `Audio chunk limit exceeded (${MAX_CHUNKS_PER_WINDOW} per ${RATE_WINDOW_MS / 1000}s)`,
          429,
          ERROR_CODES.RATE_LIMITED
        );
      }
    }

    function leaveRoom() {
      if (!session.meetingId) return;
      socket.leave(roomName(session.meetingId));
      session.meetingId = null;
      session.transcriber = null;
      session.audio = [];
      session.mime = null;
      session.state = 'idle';
      session.bytes = 0;
      session.chunksInWindow = 0;
      session.windowStartedAt = Date.now();
    }

    /** Every handler funnels through here: errors become acks, never throws. */
    const handle = (fn) => async (...args) => {
      const ack = typeof args[args.length - 1] === 'function' ? args.pop() : undefined;
      try {
        await fn(...args, ack);
      } catch (err) {
        const code = err?.code || ERROR_CODES.INTERNAL;
        const message = err?.message || 'Something went wrong';
        if (code === ERROR_CODES.INTERNAL) {
          logger.error('Socket handler failed', { event: 'n/a', userId: user.id, message });
        }
        ackErr(ack, code, message);
      }
    };

    // --- handlers ----------------------------------------------------------
    // Registered below as named event listeners; `handle` is the wrapper that
    // turns any thrown {code,message} into an ack instead of a crash.

    /** Join (or re-join) a meeting room after proving ownership. */
    socket.on(CLIENT_EVENTS.MEETING_JOIN, handle(async (meetingId, ack) => {
      const meeting = await resolveMeeting(meetingId);

      if (session.meetingId === meeting.id) {
        return ackOk(ack, { meetingId: meeting.id, state: session.state, alreadyJoined: true });
      }
      if (session.meetingId) leaveRoom();

      session.meetingId = meeting.id;
      session.state = 'idle';
      session.transcriber = new SessionTranscriber(meeting.id);
      socket.join(roomName(meeting.id));

      io.to(roomName(meeting.id)).emit(SERVER_EVENTS.MEETING_STATUS, {
        meetingId: meeting.id,
        status: 'idle',
      });

      logger.debug('Socket joined meeting room', { userId: user.id, meetingId: meeting.id });
      return ackOk(ack, { meetingId: meeting.id, state: session.state });
    }));

    socket.on(CLIENT_EVENTS.MEETING_LEAVE, handle(async (ack) => {
      if (!session.meetingId) return ackOk(ack, { left: false });
      const meetingId = session.meetingId;
      leaveRoom();
      return ackOk(ack, { left: true, meetingId });
    }));

    socket.on(CLIENT_EVENTS.RECORDING_START, handle(async (ack) => {
      requireState('idle');
      setState('recording');
      return ackOk(ack, { state: session.state });
    }));

    socket.on(CLIENT_EVENTS.RECORDING_PAUSE, handle(async (ack) => {
      requireState('recording');
      setState('paused');
      return ackOk(ack, { state: session.state });
    }));

    socket.on(CLIENT_EVENTS.RECORDING_RESUME, handle(async (ack) => {
      requireState('paused');
      setState('recording');
      return ackOk(ack, { state: session.state });
    }));

    /**
     * Stop = hand the recording to the Phase 4 background worker.
     *
     * The socket request path only does cheap work:
     *   assemble -> store audio -> mark meeting processing -> enqueue job.
     * Transcription, summary generation and persistence happen in a worker
     * (BullMQ in production, inline in dev/test) and are reported through the
     * same events the frontend already consumes.
     *
     * The ack therefore means "accepted and queued", not "transcribed": the
     * authoritative result arrives as transcription:final / processing:completed
     * (or processing:failed after the final retry).
     */
    socket.on(CLIENT_EVENTS.RECORDING_STOP, handle(async (ack) => {
      requireState('recording', 'paused');

      const meetingId = session.meetingId;
      const mime = session.mime || 'audio/webm';
      const audio = assembleAudio(session.audio);
      const room = io.to(roomName(meetingId));
      const sessionId = crypto.randomUUID();

      // From here the session refuses further audio: state guards every event.
      setState('processing');
      room.emit(SERVER_EVENTS.PROCESSING_STARTED, { meetingId });

      let stored = null;
      try {
        // 1) durable audio FIRST: a worker (possibly another process) reads it
        //    from storage. A crash after this point still leaves a retryable
        //    recording. An empty recording has no file and no engine call.
        stored = await saveAudio(audio, { meetingId, mime });

        // 2) mark the meeting processing + remember where the audio is, so a
        //    retry can re-run exactly this recording.
        await meetingService.beginProcessing(user.id, meetingId, {
          sessionId,
          audioKey: stored?.key || null,
          mime,
        });

        // 3) enqueue exactly once per (meeting, session)
        const job = await enqueue(
          JOB_TYPES.TRANSCRIBE,
          {
            meetingId,
            ownerId: user.id,
            sessionId,
            audioKey: stored?.key || null,
            mime,
          },
          {
            jobId: jobIdFor(JOB_TYPES.TRANSCRIBE, meetingId, sessionId),
            attempts: config.queue.attempts,
            backoffMs: config.queue.backoffMs,
          }
        );

        // Free the in-memory audio now that it is durable.
        session.audio = [];
        session.bytes = 0;
        session.transcriber = null;

        logger.info('Recording queued for processing', {
          meetingId,
          sessionId,
          jobId: job.id,
          bytes: audio.length,
        });

        return ackOk(ack, {
          state: session.state,
          queued: true,
          jobId: job.id,
          audioSaved: Boolean(stored),
        });
      } catch (err) {
        logger.error('Could not queue recording', {
          meetingId,
          sessionId,
          message: err.message,
        });

        setState('failed');
        room.emit(SERVER_EVENTS.PROCESSING_FAILED, {
          meetingId,
          reason: err.message || 'Could not queue recording',
          code: err.code || 'queue_unavailable',
          audioSaved: Boolean(stored),
        });

        return ackErr(
          ack,
          err.code && err.code !== 'internal_error' ? err.code : ERROR_CODES.INTERNAL,
          err.message || 'Could not queue recording'
        );
      }
    }));

    socket.on(CLIENT_EVENTS.AUDIO_CHUNK, handle(async (payload, ack) => {
      requireState('recording');

      const result = validateChunk(payload);
      if (!result.ok) {
        // Map the validation failure onto an HTTP-style status so the client
        // sees the same taxonomy as the REST API.
        const status =
          result.code === ERROR_CODES.AUDIO_TOO_LARGE
            ? 413
            : result.code === ERROR_CODES.RATE_LIMITED
              ? 429
              : 400;
        throw new AppError(result.message, status, result.code);
      }

      checkRateLimit();

      session.bytes += result.chunk.bytes;
      if (session.bytes > MAX_SESSION_BYTES) {
        throw new AppError(
          `Session audio limit reached (${MAX_SESSION_BYTES} bytes). Stop and save the recording.`,
          413,
          ERROR_CODES.SESSION_TOO_LARGE
        );
      }

      // Keep the raw bytes: `recording:stop` reassembles them into one file
      // for the transcription provider. The first chunk declares the container.
      session.audio.push({ seq: result.chunk.seq, bytes: Buffer.from(payload.data, 'base64') });
      session.mime = session.mime || result.chunk.mime;

      const events = session.transcriber.ingest(result.chunk);
      for (const event of events) {
        io.to(roomName(session.meetingId)).emit(event.name, event.payload);
      }

      return ackOk(ack, { accepted: true, seq: result.chunk.seq, bytes: session.bytes });
    }));

    socket.on('disconnect', (reason) => {
      // socket.io removes the socket from every room automatically; we only
      // log for observability and drop the session reference.
      logger.debug('Socket disconnected', { userId: user.id, reason });
      socket.data.session = null;
    });
  });

  return io;
}

module.exports = { createSocketServer };
