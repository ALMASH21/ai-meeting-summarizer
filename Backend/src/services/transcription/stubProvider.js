/**
 * Offline transcription provider (default: STT_PROVIDER=stub).
 *
 * Purpose:
 *   - the full pipeline (audio -> segments -> transcript lines -> MongoDB ->
 *     processing events) runs end to end with NO external service and NO api
 *     key, so development, CI and the test suite stay deterministic
 *   - it is the reference implementation of the provider contract
 *
 * How it "transcribes": the assembled audio is split into fixed-size windows
 * (BYTES_PER_SEGMENT) and each window becomes one segment carrying a line from
 * SAMPLE_LINES. With the demo chunk size (4096 bytes) the segmentation lines
 * up exactly with the streaming preview (one preview line per 2 chunks), so
 * partial and final transcripts tell the same story.
 *
 * Phase 4/5 keep using this when no key is configured; setting
 * STT_PROVIDER=openai switches the whole app to a real engine.
 */
const { TranscriptionError } = require('./provider');
const { SAMPLE_LINES } = require('../../socket/transcriber');

/** Bytes of audio that "contain" one segment of speech. */
const BYTES_PER_SEGMENT = 8192;
/** Seconds attributed to one segment when the engine reports no timings. */
const SECONDS_PER_SEGMENT = 5;

class StubTranscriptionProvider {
  constructor({ bytesPerSegment = BYTES_PER_SEGMENT } = {}) {
    this.name = 'stub';
    this.bytesPerSegment = bytesPerSegment;
  }

  /**
   * @param {Buffer} audio assembled audio for the whole recording
   * @param {{mime:string, meetingId:string}} _opts
   */
  async transcribe(audio, _opts = {}) {
    if (!Buffer.isBuffer(audio) || audio.length === 0) {
      throw new TranscriptionError('No audio received for this recording', {
        code: 'empty_audio',
      });
    }

    const count = Math.max(1, Math.ceil(audio.length / this.bytesPerSegment));
    const segments = [];

    for (let i = 0; i < count; i++) {
      const sample = SAMPLE_LINES[i % SAMPLE_LINES.length];
      segments.push({
        speaker: sample.speaker,
        start: i * SECONDS_PER_SEGMENT,
        end: (i + 1) * SECONDS_PER_SEGMENT,
        text: sample.text,
      });
    }

    return { provider: this.name, segments };
  }
}

module.exports = { StubTranscriptionProvider, BYTES_PER_SEGMENT, SECONDS_PER_SEGMENT };
