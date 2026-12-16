/**
 * Recording processing pipeline (Phase 4) - runs INSIDE a worker, never on the
 * socket request path.
 *
 *   1. read the assembled audio from storage (saved by the socket on stop)
 *   2. speech-to-text provider -> segments -> transcript lines
 *   3. persist exactly once (session id idempotency guard)
 *   4. publish transcription:final + completed/failed events
 *   5. hand a summary job back to the caller (Phase 5)
 *
 * Failure semantics:
 *   - the job throws so the driver retries with exponential backoff
 *   - only the FINAL attempt publishes processing:failed and leaves the meeting
 *     in 'processing' (the retry marker)
 *   - audio is never deleted on failure, so a retry can re-run it
 */
const config = require('../../config/env');
const logger = require('../../utils/logger');
const metrics = require('../../utils/metrics');
const meetingService = require('../meetingService');
const { getTranscriber, mapSegmentsToTranscript } = require('../transcription');
const { readAudio, deleteAudio } = require('../../utils/audioStore');
const { publish } = require('../realtime');
const { SERVER_EVENTS, MEETING_STATUS } = require('../../socket/events');
const { JOB_TYPES, jobIdFor } = require('../queue/jobTypes');
const { isFinalAttempt } = require('./attempts');

/**
 * @param {object} job { id, data, attemptsMade, opts }
 * @returns {Promise<{duplicate:boolean, lines:number, provider:string, summaryJob?:object}>}
 */
async function run(job) {
  const { meetingId, ownerId, sessionId, audioKey, mime } = job.data || {};
  const finalAttempt = isFinalAttempt(job);

  try {
    // 1) audio (empty recording => no file, no engine call)
    let audio = null;
    if (audioKey) {
      audio = await readAudio(audioKey);
      if (!audio || audio.length === 0) {
        throw Object.assign(new Error('Stored audio is missing or empty'), {
          code: 'audio_missing',
        });
      }
    }

    // 2) speech -> segments -> durable lines
    const hasAudio = Boolean(audio && audio.length > 0);
    const { provider, segments } = hasAudio
      ? await getTranscriber().transcribe(audio, { mime: mime || 'audio/webm', meetingId })
      : { provider: 'none', segments: [] };

    const lines = mapSegmentsToTranscript(segments);

    // 3) announce the authoritative transcript (replaces the live preview)
    publish(meetingId, SERVER_EVENTS.TRANSCRIPTION_FINAL, { meetingId, lines, provider });

    // 4) persist once (duplicate jobs are no-ops)
    const result = await meetingService.applyTranscription(ownerId, meetingId, {
      sessionId,
      lines,
    });

    publish(meetingId, SERVER_EVENTS.MEETING_STATUS, {
      meetingId,
      status: MEETING_STATUS.COMPLETED,
    });
    publish(meetingId, SERVER_EVENTS.PROCESSING_COMPLETED, { meetingId });

    metrics.inc('transcriptions_completed');
    if (result.duplicate) metrics.inc('transcriptions_duplicate');

    // 5) audio is no longer needed after a successful transcription
    if (audioKey && !config.storage.keepAudio) {
      await deleteAudio(audioKey).catch((err) =>
        logger.warn('Could not delete processed audio', { meetingId, message: err.message })
      );
    }

    const summaryJob =
      lines.length > 0
        ? {
            name: JOB_TYPES.SUMMARIZE,
            data: { meetingId, ownerId, sessionId, force: false },
            opts: {
              jobId: jobIdFor(JOB_TYPES.SUMMARIZE, meetingId, sessionId),
              attempts: config.queue.attempts,
              backoffMs: config.queue.backoffMs,
            },
          }
        : null;

    return {
      duplicate: result.duplicate,
      lines: lines.length,
      provider,
      summaryJob,
    };
  } catch (err) {
    metrics.inc('transcriptions_failed');
    logger.error('Recording processing failed', {
      meetingId,
      sessionId,
      attempt: (job.attemptsMade || 0) + 1,
      finalAttempt,
      code: err.code,
      message: err.message,
    });

    if (finalAttempt) {
      // Audio is kept on purpose: the retry endpoint can re-run this exact file.
      publish(meetingId, SERVER_EVENTS.MEETING_STATUS, {
        meetingId,
        status: 'failed',
      });
      publish(meetingId, SERVER_EVENTS.PROCESSING_FAILED, {
        meetingId,
        reason: err.message || 'Transcription failed',
        code: err.code || 'internal_error',
        audioSaved: Boolean(audioKey),
      });
    }

    throw err;
  }
}

module.exports = { run, isFinalAttempt };
