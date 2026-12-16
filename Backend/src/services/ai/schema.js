/**
 * AI output validation.
 *
 * A model (or a future provider) is untrusted input. This module is the ONLY
 * place that decides what a summary may look like before it reaches MongoDB:
 *   - summary: non-empty string, <= 50k chars
 *   - keyPoints / decisions: arrays of non-empty strings, deduped, capped
 *   - actionItems: {task, assignee?, dueDate?}; strings are accepted too
 * Anything unusable raises AIError('ai_bad_response') so the job fails and is
 * retried instead of persisting a half-empty meeting.
 */
const { AIError } = require('./provider');

const MAX_SUMMARY = 50_000;
const MAX_POINTS = 50;
const MAX_DECISIONS = 50;
const MAX_ACTIONS = 100;
const MAX_TASK = 500;
const MAX_ASSIGNEE = 120;

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeList(value, { max, maxLength }) {
  const out = [];
  const seen = new Set();
  for (const entry of Array.isArray(value) ? value : []) {
    const text =
      typeof entry === 'string'
        ? entry.trim()
        : cleanString(entry?.text || entry?.point || entry?.decision);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text.slice(0, maxLength));
    if (out.length >= max) break;
  }
  return out;
}

function normalizeActionItems(value) {
  const out = [];
  const seen = new Set();

  for (const entry of Array.isArray(value) ? value : []) {
    const raw = typeof entry === 'string' ? { task: entry } : entry;
    if (!raw || typeof raw !== 'object') continue;

    const task = cleanString(raw.task || raw.text || raw.title);
    if (!task) continue;

    const key = task.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    let dueDate = null;
    if (raw.dueDate) {
      const parsed = new Date(raw.dueDate);
      if (!Number.isNaN(parsed.getTime())) dueDate = parsed;
    }

    const assignee = cleanString(raw.assignee || raw.owner) || null;
    out.push({
      task: task.slice(0, MAX_TASK),
      assignee: assignee ? assignee.slice(0, MAX_ASSIGNEE) : null,
      dueDate,
    });

    if (out.length >= MAX_ACTIONS) break;
  }

  return out;
}

/**
 * Validate + normalise a provider result.
 * @throws {AIError} when there is nothing usable to save.
 */
function normalizeSummary(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AIError('AI returned no summary object', { code: 'ai_bad_response' });
  }

  const keyPoints = normalizeList(raw.keyPoints ?? raw.key_points ?? raw.points, {
    max: MAX_POINTS,
    maxLength: 500,
  });
  const decisions = normalizeList(raw.decisions, {
    max: MAX_DECISIONS,
    maxLength: 500,
  });
  const actionItems = normalizeActionItems(raw.actionItems ?? raw.action_items);

  let summary = cleanString(raw.summary ?? raw.overview);
  if (!summary && keyPoints.length > 0) summary = keyPoints.slice(0, 3).join(' ');

  if (!summary && keyPoints.length === 0 && decisions.length === 0 && actionItems.length === 0) {
    throw new AIError('AI returned an empty summary', { code: 'ai_bad_response' });
  }

  return {
    summary: summary.slice(0, MAX_SUMMARY),
    keyPoints,
    decisions,
    actionItems,
  };
}

module.exports = { normalizeSummary };
