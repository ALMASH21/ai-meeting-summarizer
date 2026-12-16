/**
 * Offline summariser (default: AI_PROVIDER=stub).
 *
 * It is a real (if simple) extractive summariser, not a fixture: it reads the
 * transcript, picks key lines, detects decision language and turns
 * commitment language into action items. That keeps the whole Phase 5
 * pipeline - including persistence, idempotency and socket events - testable
 * with zero network access and deterministic output.
 */
const { AIError } = require('./provider');

const DECISION_RE = /(decid|agree|approv|confirm|lock|conclusion|finali[sz]e|settled)/i;
const ACTION_RE = /(will|need to|must|should|own|action|follow up|update|send|prepare|schedule)/i;

class StubSummaryProvider {
  constructor() {
    this.name = 'stub';
  }

  async summarize({ meeting, transcript } = {}) {
    const lines = Array.isArray(transcript) ? transcript.filter((l) => l?.text?.trim()) : [];
    if (lines.length === 0) {
      throw new AIError('No transcript to summarise', { code: 'empty_transcript' });
    }

    const texts = lines.map((line) => String(line.text).trim());
    const speakers = [...new Set(lines.map((line) => String(line.speaker || '').trim()).filter(Boolean))];

    const opening = texts.slice(0, 3).join(' ');
    const summary = [
      `Meeting "${meeting?.title || 'Untitled'}" with ${speakers.length || 1} speaker(s)`,
      `and ${lines.length} transcript line(s).`,
      opening,
    ]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 50_000);

    const keyPoints = [];
    const seenPoints = new Set();
    for (const text of texts) {
      const point = text.slice(0, 240);
      if (seenPoints.has(point.toLowerCase())) continue;
      seenPoints.add(point.toLowerCase());
      keyPoints.push(point);
      if (keyPoints.length >= 5) break;
    }

    const decisions = texts
      .filter((text) => DECISION_RE.test(text))
      .slice(0, 5)
      .map((text) => text.slice(0, 240));

    const actionItems = [];
    const seenTasks = new Set();
    for (const line of lines) {
      if (!ACTION_RE.test(line.text)) continue;
      const task = String(line.text).trim().slice(0, 500);
      if (seenTasks.has(task.toLowerCase())) continue;
      seenTasks.add(task.toLowerCase());
      actionItems.push({
        task,
        assignee: line.speaker ? String(line.speaker).trim() : null,
        dueDate: null,
      });
      if (actionItems.length >= 10) break;
    }

    return { summary, keyPoints, decisions, actionItems };
  }
}

module.exports = { StubSummaryProvider };
