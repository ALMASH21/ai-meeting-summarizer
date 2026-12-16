/**
 * Socket.IO event contract - the single source of truth for the real-time API.
 *
 * Both the server handlers and the client import these names, so a rename is
 * a one-line change and typos are impossible.
 *
 * Client -> Server  (all take an ack callback: ack({ok, data | error}))
 *   meeting:join      { meetingId }
 *   meeting:leave     -
 *   recording:start   -                       state: idle|paused -> recording
 *   recording:pause   -                       state: recording  -> paused
 *   recording:resume  -                       state: paused     -> recording
 *   recording:stop    -                       state: recording|paused -> processing
 *   audio:chunk       { seq, mime, data }     base64 audio slice (during recording)
 *
 * Server -> Client
 *   meeting:status        { meetingId, status }      authoritative session state
 *   transcription:partial { meetingId, id, speaker, timestamp, text }
 *   transcription:final   { meetingId, lines: [...] }  durable, persisted
 *   speaker:detected      { meetingId, speaker, confidence }
 *   processing:started    { meetingId }
 *   processing:completed   { meetingId }
 *   processing:failed      { meetingId, reason, code, audioSaved }
 *   summary:started        { meetingId, sessionId }        Phase 5
 *   summary:completed      { meetingId, summary, keyPoints, decisions, actionItems }
 *   summary:failed         { meetingId, reason, code }
 *   server:error          { code, message }          unsolicited failures
 */

const CLIENT_EVENTS = {
  MEETING_JOIN: 'meeting:join',
  MEETING_LEAVE: 'meeting:leave',
  RECORDING_START: 'recording:start',
  RECORDING_PAUSE: 'recording:pause',
  RECORDING_RESUME: 'recording:resume',
  RECORDING_STOP: 'recording:stop',
  AUDIO_CHUNK: 'audio:chunk',
};

const SERVER_EVENTS = {
  MEETING_STATUS: 'meeting:status',
  TRANSCRIPTION_PARTIAL: 'transcription:partial',
  TRANSCRIPTION_FINAL: 'transcription:final',
  SPEAKER_DETECTED: 'speaker:detected',
  PROCESSING_STARTED: 'processing:started',
  PROCESSING_COMPLETED: 'processing:completed',
  PROCESSING_FAILED: 'processing:failed',
  SUMMARY_STARTED: 'summary:started',
  SUMMARY_COMPLETED: 'summary:completed',
  SUMMARY_FAILED: 'summary:failed',
  ERROR: 'server:error',
};

/** Session states (mirrors the frontend RecordingState). */
const SESSION_STATES = ['idle', 'recording', 'paused', 'processing', 'completed', 'failed'];

/** Persisted meeting.status values (mirrors the frontend Meeting.status). */
const MEETING_STATUS = { PROCESSING: 'processing', COMPLETED: 'completed' };

/** Machine-readable failure codes returned through acks / server:error. */
const ERROR_CODES = {
  UNAUTHORIZED: 'unauthorized',
  BAD_REQUEST: 'bad_request',
  NOT_FOUND: 'not_found', // foreign meeting id -> same code as a missing one
  INVALID_STATE: 'invalid_state',
  RATE_LIMITED: 'rate_limited',
  INVALID_AUDIO_TYPE: 'invalid_audio_type',
  AUDIO_TOO_LARGE: 'audio_too_large',
  SESSION_TOO_LARGE: 'session_too_large',
  INTERNAL: 'internal_error',
};

module.exports = {
  CLIENT_EVENTS,
  SERVER_EVENTS,
  SESSION_STATES,
  MEETING_STATUS,
  ERROR_CODES,
};
