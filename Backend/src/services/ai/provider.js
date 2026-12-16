/**
 * AI summarisation provider contract (Phase 5).
 *
 * ONE interface, two implementations:
 *   AI_PROVIDER=stub    offline, deterministic, no key (dev/CI/tests)
 *   AI_PROVIDER=openai  chat-completions JSON mode, requires OPENAI_API_KEY
 *
 *   provider.summarize({ meeting, transcript })
 *     -> { summary, keyPoints[], decisions[], actionItems[] }
 *
 * The pipeline then runs the result through schema.js before anything is
 * persisted, so a provider (or a model) cannot write a malformed summary into
 * the meeting document.
 *
 * Providers MUST:
 *   - throw AIError (never a raw fetch/parse error)
 *   - use only the transcript/meeting data they were given (no invention)
 *   - be free of I/O in the constructor (the factory builds lazily)
 */
class AIError extends Error {
  /** @param {string} message @param {{code?:string, status?:number, cause?:Error}} [meta] */
  constructor(message, { code = 'ai_failed', status, cause } = {}) {
    super(message);
    this.name = 'AIError';
    this.code = code;
    this.status = status;
    this.isOperational = true;
    if (cause) this.cause = cause;
  }
}

/**
 * @typedef {object} SummaryProvider
 * @property {string} name
 * @property {(input: {meeting: object, transcript: Array<object>}) =>
 *   Promise<{summary:string, keyPoints:string[], decisions:string[], actionItems:Array<object>}>} summarize
 */

module.exports = { AIError };
