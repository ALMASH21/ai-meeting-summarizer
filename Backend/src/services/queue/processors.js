/**
 * Job processors registration.
 *
 * Kept separate from queue/index.js so the queue module can register lazily
 * without a require cycle (processors import the pipelines, which import the
 * services, which are unaware of the queue).
 */
const logger = require('../../utils/logger');
const meetingService = require('../meetingService');
const { publish } = require('../realtime');
const { SERVER_EVENTS } = require('../../socket/events');
const { JOB_TYPES } = require('./jobTypes');
const recordingPipeline = require('../processing/recordingPipeline');
const summaryPipeline = require('../processing/summaryPipeline');

function register(driver) {
  driver.process(JOB_TYPES.TRANSCRIBE, async (job) => {
    const result = await recordingPipeline.run(job);

    // Chain Phase 5: only meetings with an actual transcript get a summary.
    if (result.summaryJob) {
      try {
        await driver.add(result.summaryJob.name, result.summaryJob.data, result.summaryJob.opts);
      } catch (err) {
        // The transcript is already safe. Surface the summary failure instead
        // of failing (and retrying) the transcription job.
        logger.error('Could not enqueue summary job', {
          meetingId: job.data?.meetingId,
          message: err.message,
        });
        await meetingService
          .setSummaryStatus(job.data.ownerId, job.data.meetingId, 'failed', null)
          .catch(() => {});
        publish(job.data.meetingId, SERVER_EVENTS.SUMMARY_FAILED, {
          meetingId: job.data.meetingId,
          reason: 'Summary job could not be queued',
          code: 'queue_unavailable',
        });
      }
    }

    return result;
  });

  driver.process(JOB_TYPES.SUMMARIZE, async (job) => summaryPipeline.run(job));
}

module.exports = { register };
