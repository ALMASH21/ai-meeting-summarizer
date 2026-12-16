/**
 * Meeting model - the aggregate root of the whole product.
 *
 * Field-for-field mirror of the frontend type in Frontend/src/types/index.ts:
 * seconds for `duration`, ISO dates for `date`/`dueDate`, nested action items
 * and transcript lines. Keeping the shape identical means the frontend can
 * later swap its localStorage store for API calls without touching pages.
 *
 * Aggregation decision: action items, participants and transcript lines live
 * INSIDE the meeting document rather than in their own collections. They are
 * always read/written together with the meeting, they are small (a meeting has
 * a handful of action items and a transcript of a few hundred lines), and this
 * makes "load meeting -> render summary" a single query. We would split them
 * out only if we needed independent scale or cross-meeting analytics at the
 * database level.
 *
 * Concurrency: nested updates go through `save()` on a loaded document, so
 * mongoose writes the whole array atomically for this aggregate.
 */
const { Schema, model } = require('mongoose');
const crypto = require('node:crypto');
const { schemaOptions } = require('./serialize');

/** uuid used as the public id of every nested item. */
const uuid = () => crypto.randomUUID();

// --- Nested value objects --------------------------------------------------
// `_id: false` + explicit `id` keeps the wire format identical to the parent.

const participantSchema = new Schema(
  {
    id: { type: String, default: uuid },
    name: { type: String, required: [true, 'Participant name is required'], trim: true },
    email: { type: String, trim: true, lowercase: true, default: null },
    role: { type: String, trim: true, default: null },
  },
  { _id: false }
);

const actionItemSchema = new Schema(
  {
    id: { type: String, default: uuid },
    task: { type: String, required: [true, 'Action item task is required'], trim: true },
    assignee: { type: String, trim: true, default: null },
    dueDate: { type: Date, default: null },
    completed: { type: Boolean, default: false },
    // 'ai' items are replaced on every summary regeneration; 'manual' items
    // (created by a user through the API) are never touched by the AI.
    source: { type: String, enum: ['manual', 'ai'], default: 'manual' },
  },
  { _id: false }
);

const transcriptLineSchema = new Schema(
  {
    id: { type: String, default: uuid },
    speaker: { type: String, required: [true, 'Transcript speaker is required'], trim: true },
    // timestamp = seconds from the start of the recording (frontend formatTimer)
    timestamp: { type: Number, min: 0, default: 0 },
    text: { type: String, required: [true, 'Transcript text is required'], trim: true },
  },
  { _id: false }
);

// --- Meeting ---------------------------------------------------------------

const meetingSchema = new Schema(
  {
    // Every document belongs to exactly one user; all queries filter by it.
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },

    // ISO date in the frontend - stored as a real Date.
    date: { type: Date, default: Date.now },

    // DURATION IS ALWAYS SECONDS (see ARCHITECTURE.txt section on conventions).
    duration: { type: Number, default: 0, min: [0, 'Duration cannot be negative'] },

    status: {
      type: String,
      enum: ['completed', 'processing'],
      default: 'completed',
    },

    participants: { type: [participantSchema], default: [] },

    summary: { type: String, default: '', maxlength: [50_000, 'Summary is too long'] },
    keyPoints: { type: [String], default: [] },
    decisions: { type: [String], default: [] },
    actionItems: { type: [actionItemSchema], default: [] },
    notes: { type: String, default: '', maxlength: [20_000, 'Notes are too long'] },
    transcript: { type: [transcriptLineSchema], default: [] },

    // --- Phase 4: background processing bookkeeping -------------------------
    // The recording session currently (or last) being processed. Set when a
    // stop is accepted, before the job is enqueued, so a retry can reuse it.
    recordingSessionId: { type: String, default: null },
    // The session whose transcript was successfully applied. This is the
    // idempotency guard: a duplicate/retried job for the same session is a
    // no-op instead of appending the transcript twice.
    transcriptSessionId: { type: String, default: null },
    // Location of the assembled audio (storage key) + its container mime.
    // Kept on the meeting so a failed transcription can be retried later.
    lastAudioKey: { type: String, default: null },
    lastAudioMime: { type: String, default: null },

    // --- Phase 5: AI summary state ------------------------------------------
    summaryStatus: {
      type: String,
      enum: ['pending', 'completed', 'failed', null],
      default: null,
    },
    summaryProvider: { type: String, default: null },
    summaryGeneratedAt: { type: Date, default: null },
    // Session whose summary was applied (idempotency guard, same pattern as
    // transcriptSessionId).
    summarySessionId: { type: String, default: null },
  },
  schemaOptions
);

// --- Indexes ----------------------------------------------------------------
// 1) "my meetings, newest first" - the list page, which is the hottest query.
meetingSchema.index({ owner: 1, date: -1 });

// 2) Status filter on the same owner-scoped scan (used by the dashboard).
meetingSchema.index({ owner: 1, status: 1 });

// 3) Full-text search across the human-written fields (Phase 6 search API).
//    The query is owner-scoped in code, so the index only narrows candidates.
meetingSchema.index({ title: 'text', summary: 'text', notes: 'text' });

module.exports = model('Meeting', meetingSchema);
