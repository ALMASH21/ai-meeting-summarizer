/**
 * AI summary pipeline (Phase 5) - runs in the worker.
 *
 *   1. load the meeting + transcript
 *   2. AI provider -> raw JSON
 *   3. schema validation/normalisation (untrusted model output)
 *   4. persist summary/keyPoints/decisions/AI action items exactly once
 *   5. publish summary:completed | summary:failed
 *
 * A summary failure does NOT damage the transcript: the meeting stays
 * 'completed' and only `summaryStatus` becomes 'failed', so the user can still
 * read the transcript and retry the summary later.
 */
const logger = require('../../utils/logger');
const metrics = require('../../utils/metrics');
const meetingService = require('../meetingService');
const { getSummarizer, normalizeSummary, AIError } = require('../ai');
const { publish } = require('../realtime');
const { SERVER_EVENTS } = require('../../socket/events');
const { isFinalAttempt } = require('./attempts');

async function run(job) {
  const { meetingId, ownerId, sessionId, force = false } = job.data || {};
  const finalAttempt = isFinalAttempt(job);

  try {
    const meeting = await meetingService.getMeeting(ownerId, meetingId);
    if (!meeting.transcript || meeting.transcript.length === 0) {
      throw new AIError('No transcript to summarise', { code: 'empty_transcript' });
    }

    await meetingService.setSummaryStatus(ownerId, meetingId, 'pending');
    publish(meetingId, SERVER_EVENTS.SUMMARY_STARTED, { meetingId, sessionId });

    const raw = await getSummarizer().summarize({
      meeting,
      transcript: meeting.transcript,
    });
    const normalized = normalizeSummary(raw);

    const result = await meetingService.applySummary(ownerId, meetingId, {
      sessionId,
      ...normalized,
      provider: getSummarizer().name,
      force,
    });

    metrics.inc('summaries_completed');
    if (result.duplicate) metrics.inc('summaries_duplicate');

    publish(meetingId, SERVER_EVENTS.SUMMARY_COMPLETED, {
      meetingId,
      sessionId,
      provider: result.meeting.summaryProvider,
      summary: result.meeting.summary,
      keyPoints: result.meeting.keyPoints,
      decisions: result.meeting.decisions,
      actionItems: result.meeting.actionItems.filter((item) => item.source === 'ai'),
      duplicate: result.duplicate,
    });

    return { duplicate: result.duplicate };
  } catch (err) {
    metrics.inc('summaries_failed');
    logger.error('Summary processing failed', {
      meetingId,
      sessionId,
      attempt: (job.attemptsMade || 0) + 1,
      finalAttempt,
      code: err.code,
      message: err.message,
    });

    if (finalAttempt) {
      // Keep the transcript usable; only the summary failed.
      await meetingService
        .setSummaryStatus(ownerId, meetingId, 'failed', null)
        .catch((saveErr) =>
          logger.warn('Could not persist summary failure state', {
            meetingId,
            message: saveErr.message,
          })
        );

      publish(meetingId, SERVER_EVENTS.SUMMARY_FAILED, {
        meetingId,
        sessionId,
        reason: err.message || 'Summary generation failed',
        code: err.code || 'internal_error',
      });
    }

    throw err;
  }
}

module.exports = { run };
