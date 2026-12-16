/**
 * Real AI summariser: OpenAI chat-completions in JSON mode.
 *
 * Active when AI_PROVIDER=openai and OPENAI_API_KEY is set. It sends the
 * transcript (truncated to AI_MAX_TRANSCRIPT_CHARS) and asks for a strict JSON
 * object. The response is parsed here; schema.js validates/normalises it
 * before persistence.
 *
 * `fetchImpl` is injectable so tests assert the exact request without network.
 * A timeout (AbortController) prevents a hanging model from holding a worker
 * slot forever.
 */
const { AIError } = require('./provider');

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';

const SYSTEM_PROMPT = [
  'You are an expert meeting analyst.',
  'Summarise the meeting using ONLY the transcript provided. Never invent facts,',
  'names, dates or decisions. Return a single JSON object with exactly these keys:',
  '{',
  '  "summary": "a concise paragraph (2-5 sentences)",',
  '  "keyPoints": ["short bullet", "..."],',
  '  "decisions": ["decision actually made in the meeting", "..."],',
  '  "actionItems": [{"task": "specific task", "assignee": "name or null", "dueDate": "ISO date or null"}]',
  '}',
  'If there are no decisions or action items, return empty arrays. Do not wrap the JSON in markdown.',
].join(' ');

class OpenAISummaryProvider {
  constructor({
    apiKey,
    model = 'gpt-4o-mini',
    baseUrl = DEFAULT_BASE_URL,
    timeoutMs = 60_000,
    maxTranscriptChars = 24_000,
    fetchImpl = globalThis.fetch,
  }) {
    if (!apiKey) {
      throw new AIError('OPENAI_API_KEY is required for AI_PROVIDER=openai', {
        code: 'ai_not_configured',
      });
    }
    if (typeof fetchImpl !== 'function') {
      throw new AIError('fetch is not available in this runtime', { code: 'ai_not_configured' });
    }

    this.name = 'openai';
    this.apiKey = apiKey;
    this.model = model;
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.timeoutMs = timeoutMs;
    this.maxTranscriptChars = maxTranscriptChars;
    this.fetch = fetchImpl;
  }

  async summarize({ meeting, transcript } = {}) {
    const lines = Array.isArray(transcript) ? transcript.filter((l) => l?.text?.trim()) : [];
    if (lines.length === 0) {
      throw new AIError('No transcript to summarise', { code: 'empty_transcript' });
    }

    const transcriptText = lines
      .map((line) => `[${line.speaker || 'Speaker'}] ${String(line.text).trim()}`)
      .join('\n')
      .slice(0, this.maxTranscriptChars);

    const body = {
      model: this.model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Meeting title: ${meeting?.title || 'Untitled'}\n\nTranscript:\n${transcriptText}`,
        },
      ],
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res;
    try {
      res = await this.fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      throw new AIError(
        err?.name === 'AbortError'
          ? `AI summarisation timed out after ${this.timeoutMs}ms`
          : `AI summarisation request failed: ${err.message}`,
        { code: err?.name === 'AbortError' ? 'ai_timeout' : 'ai_unreachable', cause: err }
      );
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      const detail = await safeDetail(res);
      throw new AIError(`AI summarisation failed upstream (HTTP ${res.status})${detail}`, {
        code: 'ai_upstream_error',
        status: res.status,
      });
    }

    let payload;
    try {
      payload = await res.json();
    } catch (err) {
      throw new AIError('AI returned a malformed response', { code: 'ai_bad_response', cause: err });
    }

    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new AIError('AI returned an empty summary', { code: 'ai_bad_response' });
    }

    try {
      return JSON.parse(content);
    } catch (err) {
      throw new AIError('AI returned invalid JSON', { code: 'ai_bad_response', cause: err });
    }
  }
}

async function safeDetail(res) {
  try {
    const body = await res.json();
    const message = body?.error?.message;
    return message ? `: ${String(message).slice(0, 200)}` : '';
  } catch {
    return '';
  }
}

module.exports = { OpenAISummaryProvider, SYSTEM_PROMPT };
