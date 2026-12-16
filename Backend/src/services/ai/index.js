/**
 * AI provider factory (env driven, lazily cached).
 *
 *   AI_PROVIDER=stub    (default) - offline, deterministic, no key
 *   AI_PROVIDER=openai            - requires OPENAI_API_KEY
 *
 * The worker imports only getSummarizer(); switching models is a .env change.
 */
const config = require('../../config/env');
const { StubSummaryProvider } = require('./stubProvider');
const { OpenAISummaryProvider } = require('./openaiProvider');
const { AIError } = require('./provider');
const { normalizeSummary } = require('./schema');

let cached = null;

function getSummarizer() {
  if (cached) return cached;

  const { provider, openai } = config.ai;

  if (provider === 'openai') cached = new OpenAISummaryProvider(openai);
  else if (provider === 'stub') cached = new StubSummaryProvider();
  else {
    throw new AIError(`Unknown AI_PROVIDER "${provider}" (expected stub|openai)`, {
      code: 'ai_not_configured',
    });
  }

  return cached;
}

/** Test hooks. */
function resetSummarizer() {
  cached = null;
}

function setSummarizer(provider) {
  cached = provider;
}

module.exports = { getSummarizer, resetSummarizer, setSummarizer, normalizeSummary, AIError };
