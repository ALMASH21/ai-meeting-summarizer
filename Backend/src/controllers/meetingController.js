/**
 * Meeting controller - thin HTTP adapter over meetingService.
 *
 * The owner ALWAYS comes from `req.user` (the authenticated session), never
 * from the body/query/params - that single rule is what makes cross-account
 * access impossible regardless of what a client sends.
 */
const asyncHandler = require('../utils/asyncHandler');
const { ok, BadRequestError, ConflictError } = require('../utils/errors');
const meetingService = require('../services/meetingService');
const config = require('../config/env');
const { enqueue } = require('../services/queue');
const { JOB_TYPES, jobIdFor } = require('../services/queue/jobTypes');
const { publish } = require('../services/realtime');
const { SERVER_EVENTS } = require('../socket/events');

/** GET /api/v1/meetings?page&limit&sort&status */
const list = asyncHandler(async (req, res) => {
  const { meetings, meta } = await meetingService.listMeetings(req.user.id, req.query);
  return ok(res, meetings, meta);
});

/** GET /api/v1/meetings/:id */
const get = asyncHandler(async (req, res) => {
  const meeting = await meetingService.getMeeting(req.user.id, req.params.id);
  return ok(res, meeting);
});

/** POST /api/v1/meetings */
const create = asyncHandler(async (req, res) => {
  const meeting = await meetingService.createMeeting(req.user.id, req.body);
  return ok(res, meeting, undefined, 201);
});

/** PATCH /api/v1/meetings/:id */
const update = asyncHandler(async (req, res) => {
  const meeting = await meetingService.updateMeeting(req.user.id, req.params.id, req.body);
  return ok(res, meeting);
});

/** DELETE /api/v1/meetings/:id */
const remove = asyncHandler(async (req, res) => {
  await meetingService.deleteMeeting(req.user.id, req.params.id);
  return ok(res, { id: req.params.id, deleted: true });
});

/** POST /api/v1/meetings/:id/action-items */
const createActionItem = asyncHandler(async (req, res) => {
  const item = await meetingService.addItem(req.user.id, req.params.id, req.body);
  return ok(res, item, undefined, 201);
});

/** PATCH /api/v1/meetings/:id/action-items/:itemId  (edit OR toggle completion) */
const updateActionItem = asyncHandler(async (req, res) => {
  const item = await meetingService.updateActionItem(
    req.user.id,
    req.params.id,
    req.params.itemId,
    req.body
  );
  return ok(res, item);
});

/** DELETE /api/v1/meetings/:id/action-items/:itemId */
const deleteActionItem = asyncHandler(async (req, res) => {
  await meetingService.deleteActionItem(req.user.id, req.params.id, req.params.itemId);
  return ok(res, { id: req.params.itemId, deleted: true });
});

/** GET /api/v1/meetings/search?q=... */
const search = asyncHandler(async (req, res) => {
  const { meetings, meta } = await meetingService.searchMeetings(req.user.id, req.query);
  return ok(res, meetings, meta);
});

/** GET /api/v1/meetings/:id/export?format=md|txt|json */
const exportMeeting = asyncHandler(async (req, res) => {
  const { filename, contentType, content } = await meetingService.exportMeeting(
    req.user.id,
    req.params.id,
    req.query.format || 'md'
  );

  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(content);
});

/** POST /api/v1/meetings/:id/summary  { force?: boolean } */
const summarize = asyncHandler(async (req, res) => {
  const force = req.body?.force === true;
  const meeting = await meetingService.getMeeting(req.user.id, req.params.id);

  if (!meeting.transcript || meeting.transcript.length === 0) {
    throw new BadRequestError('Meeting has no transcript yet - record a meeting first');
  }
  if (meeting.summaryStatus === 'completed' && !force) {
    throw new ConflictError('Summary already exists; pass { "force": true } to regenerate');
  }

  const sessionId =
    meeting.transcriptSessionId || meeting.recordingSessionId || `manual-${Date.now()}`;
  const suffix = force ? `${sessionId}-force-${Date.now()}` : sessionId;

  const job = await enqueue(
    JOB_TYPES.SUMMARIZE,
    { meetingId: meeting.id, ownerId: req.user.id, sessionId, force },
    {
      jobId: jobIdFor(JOB_TYPES.SUMMARIZE, meeting.id, suffix),
      attempts: config.queue.attempts,
      backoffMs: config.queue.backoffMs,
    }
  );

  return ok(res, { meetingId: meeting.id, jobId: job.id, queued: true }, undefined, 202);
});

/** POST /api/v1/meetings/:id/transcription/retry */
const retryTranscription = asyncHandler(async (req, res) => {
  const meeting = await meetingService.getMeeting(req.user.id, req.params.id);

  if (!meeting.lastAudioKey) {
    throw new BadRequestError('No stored audio to retry - record the meeting again');
  }
  if (
    meeting.status === 'completed' &&
    meeting.transcriptSessionId &&
    meeting.transcriptSessionId === meeting.recordingSessionId
  ) {
    throw new ConflictError('This recording was already transcribed');
  }

  const sessionId = meeting.recordingSessionId || `retry-${Date.now()}`;
  publish(meeting.id, SERVER_EVENTS.MEETING_STATUS, {
    meetingId: meeting.id,
    status: 'processing',
  });
  publish(meeting.id, SERVER_EVENTS.PROCESSING_STARTED, { meetingId: meeting.id });

  const job = await enqueue(
    JOB_TYPES.TRANSCRIBE,
    {
      meetingId: meeting.id,
      ownerId: req.user.id,
      sessionId,
      audioKey: meeting.lastAudioKey,
      mime: meeting.lastAudioMime || 'audio/webm',
    },
    {
      jobId: jobIdFor(
        JOB_TYPES.TRANSCRIBE,
        meeting.id,
        `${sessionId}-retry-${Date.now()}`
      ),
      attempts: config.queue.attempts,
      backoffMs: config.queue.backoffMs,
    }
  );

  return ok(res, { meetingId: meeting.id, jobId: job.id, queued: true }, undefined, 202);
});

module.exports = {
  list,
  get,
  create,
  update,
  remove,
  createActionItem,
  updateActionItem,
  deleteActionItem,
  search,
  exportMeeting,
  summarize,
  retryTranscription,
};
