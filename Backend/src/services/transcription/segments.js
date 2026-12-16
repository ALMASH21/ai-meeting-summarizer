/**
 * Segment -> transcript line mapping.
 *
 * This is the LAST step before persistence, and the single place that decides
 * the shape of `meeting.transcript`:
 *     { id, speaker, timestamp (SECONDS), text }
 *
 * Rules:
 *   - text is trimmed; empty segments are dropped (a provider returning only
 *     whitespace must not create blank lines)
 *   - timestamp prefers the provider's `start` (seconds, already), else falls
 *     back to `index * secondsPerSegment` so ordering always survives
 *   - speaker: provider diarisation wins, otherwise the detected speaker from
 *     the live session, otherwise a stable placeholder
 */
const crypto = require('node:crypto');

const FALLBACK_SPEAKER = 'Speaker 1';
const DEFAULT_SECONDS_PER_SEGMENT = 5;

function mapSegmentsToTranscript(segments, { defaultSpeaker, secondsPerSegment } = {}) {
  const fallback = (defaultSpeaker || FALLBACK_SPEAKER).trim() || FALLBACK_SPEAKER;
  const step = secondsPerSegment || DEFAULT_SECONDS_PER_SEGMENT;

  return (Array.isArray(segments) ? segments : [])
    .map((segment, index) => {
      const text = String(segment?.text ?? '').trim();
      const speaker = String(segment?.speaker ?? '').trim() || fallback;
      const start = Number(segment?.start);

      return {
        id: crypto.randomUUID(),
        speaker,
        timestamp: Number.isFinite(start) && start >= 0 ? Math.round(start) : index * step,
        text,
      };
    })
    .filter((line) => line.text.length > 0);
}

module.exports = { mapSegmentsToTranscript, FALLBACK_SPEAKER, DEFAULT_SECONDS_PER_SEGMENT };
