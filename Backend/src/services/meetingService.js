/**
 * Meeting service - business rules for the meeting aggregate.
 *
 * Contract with the rest of the app: every function takes `ownerId` (from the
 * authenticated user, NEVER from the request body). The repository query then
 * becomes `{ _id, owner }`, so:
 *   - a foreign meeting id  -> null -> 404 (same as a nonexistent id)
 *   - an invalid ObjectId   -> null -> 404 (no CastError 500s)
 *   - a deleted meeting     -> null -> 404
 * There is no code path where one user can observe another user's meeting.
 *
 * Field policy:
 *   - `owner` is server-owned and cannot be written by any client payload.
 *   - Update payloads are whitelisted (`EDITABLE_FIELDS`); unknown keys are
 *     dropped rather than rejected, so adding a client field early never 500s.
 */
const meetingRepository = require('../repositories/meetingRepository');
const { NotFoundError, ValidationError } = require('../utils/errors');

/** Client-writable meeting fields (in whitelist order, used by update). */
const EDITABLE_FIELDS = [
  'title',
  'date',
  'duration',
  'status',
  'notes',
  'summary',
  'keyPoints',
  'decisions',
  'participants',
  'transcript',
];

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;

/** Keep only whitelisted keys that are actually present in the payload. */
function pickEditable(payload) {
  const out = {};
  for (const field of EDITABLE_FIELDS) {
    if (payload[field] !== undefined) out[field] = payload[field];
  }
  return out;
}

/** Clamp/parse list query params coming from the validator layer. */
function parseListParams({ page, limit, sort, status }) {
  const pageNum = Math.max(Number.parseInt(page, 10) || DEFAULT_PAGE, 1);
  const limitNum = Math.min(Math.max(Number.parseInt(limit, 10) || DEFAULT_LIMIT, 1), 100);

  const filter = {};
  if (status) filter.status = status;

  return { page: pageNum, limit: limitNum, sort: sort || 'newest', filter };
}

async function listMeetings(ownerId, query) {
  const { page, limit, sort, filter } = parseListParams(query);
  const { docs, total } = await meetingRepository.list(ownerId, { filter, page, limit, sort });

  return {
    meetings: docs,
    meta: {
      page,
      limit,
      sort,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
      hasMore: page * limit < total,
    },
  };
}

/** Load a meeting the owner is allowed to see, or throw 404. */
async function getMeetingOrThrow(ownerId, meetingId) {
  const meeting = await meetingRepository.findById(ownerId, meetingId);
  if (!meeting) throw new NotFoundError('Meeting not found');
  return meeting;
}

async function getMeeting(ownerId, meetingId) {
  return getMeetingOrThrow(ownerId, meetingId);
}

async function createMeeting(ownerId, payload) {
  const editable = pickEditable(payload);

  // title is required by the schema; normalise empties before the attempt so
  // the caller gets our error envelope instead of a raw mongoose ValidationError.
  if (!editable.title || !editable.title.trim()) {
    throw new ValidationError([{ field: 'body.title', message: 'Title is required' }]);
  }

  // Server-owned fields are set here, never taken from the body.
  return meetingRepository.create({ ...editable, owner: ownerId });
}

async function updateMeeting(ownerId, meetingId, payload) {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);

  const editable = pickEditable(payload);
  if (Object.keys(editable).length === 0) {
    throw new ValidationError([{ field: 'body', message: 'Provide at least one field to update' }]);
  }

  // Assign through the document (not findOneAndUpdate) so mongoose runs the
  // schema validation and the updated doc can be returned directly.
  for (const [key, value] of Object.entries(editable)) meeting.set(key, value);
  return meetingRepository.save(meeting);
}

async function deleteMeeting(ownerId, meetingId) {
  const deleted = await meetingRepository.remove(ownerId, meetingId);
  if (!deleted) throw new NotFoundError('Meeting not found');
  return deleted;
}

// --- Nested action items ---------------------------------------------------
// Loaded aggregate + save() keeps the action-item rules next to the meeting
// rules and makes the update atomic for this document.

async function addItem(ownerId, meetingId, { task, assignee, dueDate, completed }) {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);
  meeting.actionItems.push({
    task,
    assignee: assignee ?? null,
    dueDate: dueDate ?? null,
    completed: Boolean(completed),
  });
  await meetingRepository.save(meeting);
  return meeting.actionItems[meeting.actionItems.length - 1];
}

/**
 * Find a nested action item by its public `id`.
 * NOTE: we cannot use mongoose' `arr.id()` helper here - our subdocuments are
 * schema-level `_id: false` (public ids are UUIDs), so the helper, which casts
 * against `_id`, would never match. A linear scan is correct and cheap: a
 * meeting holds a handful of items and the array is already in memory.
 */
function requireActionItem(meeting, itemId) {
  const item = meeting.actionItems.find((entry) => entry.id === itemId);
  if (!item) throw new NotFoundError('Action item not found');
  return item;
}

async function updateActionItem(ownerId, meetingId, itemId, payload) {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);
  const item = requireActionItem(meeting, itemId);

  // Whitelist: same policy as the meeting itself.
  if (payload.task !== undefined) item.task = payload.task;
  if (payload.assignee !== undefined) item.assignee = payload.assignee;
  if (payload.dueDate !== undefined) item.dueDate = payload.dueDate;
  if (payload.completed !== undefined) item.completed = Boolean(payload.completed);

  await meetingRepository.save(meeting);
  return item;
}

async function deleteActionItem(ownerId, meetingId, itemId) {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);
  const item = requireActionItem(meeting, itemId);
  const index = meeting.actionItems.indexOf(item);

  // NOTE: subdocument `deleteOne()` cannot be used here - these subdocuments
  // are schema-level `_id: false`, and mongoose refuses to remove one without
  // an _id. Splicing out the element and flagging the path is the supported way
  // to mutate an array of _id-less subdocuments; save() then persists it.
  meeting.actionItems.splice(index, 1);
  meeting.markModified('actionItems');

  await meetingRepository.save(meeting);
  return meeting;
}

// --- Used by the socket layer (Phase 2) ------------------------------------

/**
 * Append finalized transcript lines produced by a recording session.
 *
 * Lines arrive only from the `recording:stop` handler, never from a client
 * payload, so a user cannot inject text into someone else's meeting: the
 * lookup is owner-scoped and the lines are built server-side. Schema
 * validation (speaker/text required, timestamp >= 0) runs on save; a failure
 * surfaces as a 400-class ValidationError and the socket emits
 * `processing:failed`.
 *
 * @param {Array<{speaker:string,timestamp:number,text:string,id?:string}>} lines
 * @returns {Promise<object>} the updated meeting document
 */
async function appendTranscript(ownerId, meetingId, lines) {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);

  meeting.transcript.push(
    ...lines.map((line) => ({
      id: line.id, // generated by the transcriber; default applies if missing
      speaker: String(line.speaker ?? '').trim(),
      timestamp: Math.max(Number(line.timestamp) || 0, 0),
      text: String(line.text ?? '').trim(),
    }))
  );
  meeting.markModified('transcript'); // array of value objects

  return meetingRepository.save(meeting);
}

/**
 * Flip meeting.status between the two persisted values the frontend knows
 * ('processing' | 'completed'). Used by the recording pipeline; the enum in the
 * schema rejects anything else, so a bug here cannot corrupt the field.
 */
async function setStatus(ownerId, meetingId, status) {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);
  meeting.status = status;
  return meetingRepository.save(meeting);
}

// --- Phase 4: background processing ----------------------------------------

/**
 * Mark a meeting as processing and remember WHERE its audio lives.
 *
 * This happens before the job is enqueued. If the process dies after the
 * enqueue, the meeting is still 'processing' and the audio key is on the
 * document, so a retry has everything it needs.
 */
async function beginProcessing(ownerId, meetingId, { sessionId, audioKey, mime }) {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);
  meeting.status = 'processing';
  meeting.recordingSessionId = sessionId;
  meeting.lastAudioKey = audioKey || null;
  meeting.lastAudioMime = mime || null;
  return meetingRepository.save(meeting);
}

/**
 * Apply a finished transcription exactly once.
 *
 * Idempotency: `transcriptSessionId` records the last session whose lines were
 * written. A duplicate job (BullMQ retry, manual retry, double click) returns
 * `{duplicate:true}` and leaves the transcript untouched instead of appending
 * the same lines twice.
 */
async function applyTranscription(ownerId, meetingId, { sessionId, lines = [] }) {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);

  if (sessionId && meeting.transcriptSessionId === sessionId) {
    return { meeting, duplicate: true, appended: 0 };
  }

  meeting.transcript.push(
    ...lines.map((line) => ({
      id: line.id,
      speaker: String(line.speaker ?? '').trim(),
      timestamp: Math.max(Number(line.timestamp) || 0, 0),
      text: String(line.text ?? '').trim(),
    }))
  );
  meeting.markModified('transcript');
  meeting.transcriptSessionId = sessionId || meeting.transcriptSessionId;
  meeting.status = 'completed';

  const saved = await meetingRepository.save(meeting);
  return { meeting: saved, duplicate: false, appended: lines.length };
}

/** Update the AI summary state without touching the transcript. */
async function setSummaryStatus(ownerId, meetingId, status, provider = null) {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);
  meeting.summaryStatus = status;
  if (provider !== undefined) meeting.summaryProvider = provider;
  return meetingRepository.save(meeting);
}

/**
 * Apply a validated AI summary exactly once per session (unless `force`).
 *
 * AI action items are replaced on regeneration; manual action items created
 * through the API are preserved. The summary fields themselves are overwritten.
 */
async function applySummary(
  ownerId,
  meetingId,
  { sessionId, summary, keyPoints = [], decisions = [], actionItems = [], provider, force = false }
) {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);

  if (
    !force &&
    sessionId &&
    meeting.summarySessionId === sessionId &&
    meeting.summaryStatus === 'completed'
  ) {
    return { meeting, duplicate: true };
  }

  meeting.summary = summary;
  meeting.keyPoints = keyPoints;
  meeting.decisions = decisions;

  // Keep user-created items; replace only the previous AI-generated set.
  meeting.actionItems = meeting.actionItems.filter((item) => item.source !== 'ai');
  meeting.actionItems.push(
    ...actionItems.map((item) => ({
      task: item.task,
      assignee: item.assignee ?? null,
      dueDate: item.dueDate ?? null,
      completed: false,
      source: 'ai',
    }))
  );
  meeting.markModified('actionItems');

  meeting.summaryStatus = 'completed';
  meeting.summaryProvider = provider || null;
  meeting.summaryGeneratedAt = new Date();
  meeting.summarySessionId = sessionId || meeting.summarySessionId;

  const saved = await meetingRepository.save(meeting);
  return { meeting: saved, duplicate: false };
}

// --- Phase 6: search + export ----------------------------------------------

async function searchMeetings(ownerId, { q, page, limit }) {
  const pageNum = Math.max(Number.parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(Number.parseInt(limit, 10) || DEFAULT_LIMIT, 1), 100);

  const { docs, total, mode } = await meetingRepository.search(ownerId, {
    query: q,
    page: pageNum,
    limit: limitNum,
  });

  return {
    meetings: docs,
    meta: {
      query: q,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
      hasMore: pageNum * limitNum < total,
      mode,
    },
  };
}

const EXPORT_FORMATS = {
  md: { ext: 'md', contentType: 'text/markdown; charset=utf-8' },
  txt: { ext: 'txt', contentType: 'text/plain; charset=utf-8' },
  json: { ext: 'json', contentType: 'application/json; charset=utf-8' },
};

function formatDuration(seconds) {
  const total = Math.max(Number(seconds) || 0, 0);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function formatTimestamp(seconds) {
  const total = Math.max(Number(seconds) || 0, 0);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function exportAsMarkdown(meeting) {
  const lines = [];
  lines.push(`# ${meeting.title}`, '');
  lines.push(`- **Date:** ${new Date(meeting.date).toISOString()}`);
  lines.push(`- **Duration:** ${formatDuration(meeting.duration)}`);
  lines.push(`- **Status:** ${meeting.status}`);
  if (meeting.summaryProvider) lines.push(`- **Summary by:** ${meeting.summaryProvider}`);
  lines.push('');

  if (meeting.participants?.length) {
    lines.push('## Participants', '');
    for (const p of meeting.participants) {
      const extra = [p.role, p.email].filter(Boolean).join(', ');
      lines.push(`- ${p.name}${extra ? ` (${extra})` : ''}`);
    }
    lines.push('');
  }

  if (meeting.summary) lines.push('## Summary', '', meeting.summary, '');
  if (meeting.keyPoints?.length) {
    lines.push('## Key points', '');
    for (const point of meeting.keyPoints) lines.push(`- ${point}`);
    lines.push('');
  }
  if (meeting.decisions?.length) {
    lines.push('## Decisions', '');
    for (const decision of meeting.decisions) lines.push(`- ${decision}`);
    lines.push('');
  }
  if (meeting.actionItems?.length) {
    lines.push('## Action items', '');
    for (const item of meeting.actionItems) {
      const meta = [item.assignee, item.dueDate ? new Date(item.dueDate).toISOString() : null]
        .filter(Boolean)
        .join(' · ');
      lines.push(`- [${item.completed ? 'x' : ' '}] ${item.task}${meta ? ` — ${meta}` : ''}`);
    }
    lines.push('');
  }
  if (meeting.notes) lines.push('## Notes', '', meeting.notes, '');
  if (meeting.transcript?.length) {
    lines.push('## Transcript', '');
    for (const line of meeting.transcript) {
      lines.push(`**[${formatTimestamp(line.timestamp)}] ${line.speaker}:** ${line.text}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function exportAsText(meeting) {
  // Markdown with the decoration stripped is a perfectly readable .txt.
  return exportAsMarkdown(meeting)
    .replace(/^#+\s*/gm, '')
    .replace(/\*\*/g, '')
    .replace(/^- \[[ x]\] /gm, '- ');
}

/**
 * Export one meeting in a user-facing format.
 * @returns {{filename:string, contentType:string, content:string}}
 */
async function exportMeeting(ownerId, meetingId, format = 'md') {
  const meeting = await getMeetingOrThrow(ownerId, meetingId);
  const spec = EXPORT_FORMATS[format];
  if (!spec) throw new ValidationError([{ field: 'query.format', message: 'format must be md, txt or json' }]);

  const content =
    format === 'json'
      ? JSON.stringify(meeting.toJSON ? meeting.toJSON() : meeting, null, 2)
      : format === 'txt'
        ? exportAsText(meeting)
        : exportAsMarkdown(meeting);

  const safeTitle = String(meeting.title || 'meeting')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60) || 'meeting';

  return {
    filename: `${safeTitle}-${meeting.id}.${spec.ext}`,
    contentType: spec.contentType,
    content,
  };
}

module.exports = {
  listMeetings,
  getMeeting,
  createMeeting,
  updateMeeting,
  deleteMeeting,
  addItem,
  updateActionItem,
  deleteActionItem,
  appendTranscript,
  setStatus,
  beginProcessing,
  applyTranscription,
  setSummaryStatus,
  applySummary,
  searchMeetings,
  exportMeeting,
  EXPORT_FORMATS,
  EDITABLE_FIELDS,
};
