/**
 * Transcription bridge.
 *
 * Phase 2 ships the EVENT PIPELINE; the actual speech-to-text engine lands in
 * Phase 3. This file is the seam: the socket layer never knows where text
 * comes from - it calls `ingest()` / `flush()` and emits whatever events come
 * back. Replacing SessionTranscriber with a Whisper/Deepgram/streaming client
 * changes nothing outside this file.
 *
 * Behaviour of the Phase 2 implementation (deterministic, so tests can rely
 * on it):
 *   - every 2nd accepted audio chunk yields one transcript line
 *   - a speaker change emits `speaker:detected` first
 *   - lines are emitted as `transcription:partial` while recording
 *   - `flush()` on stop returns the completed lines, which the socket layer
 *     emits as `transcription:final` and persists to the meeting document
 */
const crypto = require('node:crypto');

/** Demo content, mirrors the feel of Frontend/src/data/recording.ts */
const SAMPLE_LINES = [
  { speaker: 'Alex Morgan', text: "Let's start with the Q1 roadmap review." },
  { speaker: 'Sam Rivera', text: 'The API layer is on track for the end of the month.' },
  { speaker: 'Priya Shah', text: 'Design handoff for the recording screen is done.' },
  { speaker: 'Alex Morgan', text: 'Great, then we lock the scope today.' },
  { speaker: 'Sam Rivera', text: 'I will own the socket streaming piece this sprint.' },
  { speaker: 'Priya Shah', text: 'I will update the action items after this call.' },
];

/** Seconds of simulated audio per emitted line. */
const SECONDS_PER_LINE = 5;
/** Accepted chunks per emitted line. */
const CHUNKS_PER_LINE = 2;

class SessionTranscriber {
  /** @param {string} meetingId owner meeting this session belongs to */
  constructor(meetingId) {
    this.meetingId = meetingId;
    this.lines = []; // completed lines of the current recording session
    this.cursor = 0; // position in SAMPLE_LINES (cycles)
    this.chunks = 0; // accepted chunks seen so far
    this.currentSpeaker = null;
  }

  /**
   * Feed one accepted audio chunk.
   * @returns {Array<{name:string,payload:object}>} events to emit to the room
   */
  ingest() {
    this.chunks += 1;
    if (this.chunks % CHUNKS_PER_LINE !== 0) return [];

    const sample = SAMPLE_LINES[this.cursor % SAMPLE_LINES.length];
    const index = this.cursor;
    this.cursor += 1;

    const line = {
      id: crypto.randomUUID(),
      speaker: sample.speaker,
      timestamp: index * SECONDS_PER_LINE,
      text: sample.text,
    };
    this.lines.push(line);

    const events = [];

    if (this.currentSpeaker !== line.speaker) {
      this.currentSpeaker = line.speaker;
      events.push({
        name: 'speaker:detected',
        payload: {
          meetingId: this.meetingId,
          speaker: line.speaker,
          confidence: 0.9 + (index % 10) / 100,
        },
      });
    }

    events.push({
      name: 'transcription:partial',
      payload: { meetingId: this.meetingId, isFinal: false, ...line },
    });

    return events;
  }

  /**
   * Stop of recording: return every line captured in this session.
   * Called once; the caller emits them as `transcription:final` and persists.
   * @returns {Array<object>} transcript lines
   */
  flush() {
    const lines = this.lines;
    this.lines = [];
    this.currentSpeaker = null;
    return lines;
  }
}

module.exports = { SessionTranscriber, SAMPLE_LINES };
