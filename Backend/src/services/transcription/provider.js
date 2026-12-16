/**
 * Transcription provider contract.
 *
 * ONE interface, many implementations (stub today, a real STT engine behind
 * STT_PROVIDER=openai, others later). The socket layer only ever sees:
 *
 *   provider.transcribe(audio, { mime, meetingId })
 *     -> { provider: string, segments: Segment[] }
 *
 *   Segment = { speaker?: string, start?: number, end?: number, text: string }
 *     - `start`/`end` are SECONDS from the start of the recording (the
 *       frontend's transcript.timestamp convention). When a provider has no
 *       timing information the mapper fills it in.
 *     - `speaker` is optional: engines with diarisation return it, Whisper
 *       does not (the mapper then uses a default speaker).
 *
 * A provider MUST:
 *   - validate its input (reject empty audio with a typed error)
 *   - never throw raw fetch/driver errors: wrap them in TranscriptionError so
 *     the socket layer can answer with a stable error code
 *   - be free of I/O in the constructor (the factory builds it lazily)
 */
class TranscriptionError extends Error {
  /** @param {string} message @param {{code?:string, status?:number, cause?:Error}} [meta] */
  constructor(message, { code = 'transcription_failed', status, cause } = {}) {
    super(message);
    this.name = 'TranscriptionError';
    this.code = code; // stable code for the processing:failed event
    this.status = status; // upstream HTTP status when there was one
    this.isOperational = true;
    if (cause) this.cause = cause;
  }
}

/**
 * @typedef {object} TranscriptionProvider
 * @property {string} name
 * @property {(audio: Buffer, opts: {mime: string, meetingId: string}) =>
 *   Promise<{provider: string, segments: Array<{speaker?:string,start?:number,end?:number,text:string}>}>} transcribe
 */

module.exports = { TranscriptionError };
