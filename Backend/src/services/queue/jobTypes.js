/**
 * Background job contract (Phase 4).
 *
 * Job names are stable identifiers shared by producers (socket/REST) and
 * workers. Job ids are deterministic so a duplicate enqueue is rejected:
 * BullMQ cannot use `:` in a job id, hence the `-` separator.
 */
const JOB_TYPES = {
  TRANSCRIBE: 'transcribe-recording',
  SUMMARIZE: 'summarize-meeting',
};

/** Deterministic idempotency key for one meeting + one recording session. */
function jobIdFor(type, meetingId, sessionId) {
  const safe = (value) => String(value || 'none').replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safe(type)}-${safe(meetingId)}-${safe(sessionId)}`;
}

module.exports = { JOB_TYPES, jobIdFor };
