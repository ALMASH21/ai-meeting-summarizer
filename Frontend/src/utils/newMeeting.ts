import type { Meeting, Participant, TranscriptLine } from '../types'
import { LIVE_TRANSCRIPT, RECORDING_PARTICIPANTS } from '../data/recording'
import { formatDuration, isoDaysFromNow, uid } from './format'

interface NewMeetingInput {
  title: string
  duration: number
  lines: TranscriptLine[]
}

function toParticipant(name: string): Participant {
  return {
    id: `p_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    name,
    email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@meetly.ai`,
  }
}

export function buildMeetingFromRecording({ title, duration, lines }: NewMeetingInput): Meeting {
  const safeDuration = Math.max(duration, 60)
  const transcript =
    lines.length >= 4
      ? lines
      : LIVE_TRANSCRIPT.slice(0, 6).map((line, index) => ({
          id: `line_${index}`,
          speaker: line.speaker,
          timestamp: Math.round((safeDuration / 7) * (index + 1)),
          text: line.text,
        }))

  return {
    id: uid('mtg'),
    title,
    date: new Date().toISOString(),
    duration: safeDuration,
    status: 'completed',
    participants: RECORDING_PARTICIPANTS.map(toParticipant),
    summary: `${title} brought the team together to review progress and agree on next steps. The conversation covered current priorities, open risks, and ownership for the coming week. ${transcript.length} transcript segments were captured, and three follow-up items were assigned with clear due dates.`,
    keyPoints: [
      'The team reviewed progress against the current quarter’s priorities.',
      'Open risks were raised early, with mitigation owners assigned during the meeting.',
      'A shorter path to value was preferred over a larger redesign.',
      'Follow-ups were consolidated into a single owner-tracked list.',
    ],
    decisions: [
      'Ship the smaller fix first and revisit the larger redesign next quarter.',
      'Keep the current model as the default until quality metrics improve.',
    ],
    actionItems: [
      {
        id: uid('act'),
        task: 'Share the updated mockups with the team',
        assignee: 'Dana Whitfield',
        dueDate: isoDaysFromNow(2, 17),
        completed: false,
      },
      {
        id: uid('act'),
        task: 'Publish the deploy freeze schedule',
        assignee: 'Marcus Lee',
        dueDate: isoDaysFromNow(4, 17),
        completed: false,
      },
      {
        id: uid('act'),
        task: 'Send the recap and owners to all participants',
        assignee: 'Alex Morgan',
        dueDate: isoDaysFromNow(1, 17),
        completed: false,
      },
    ],
    notes: '',
    transcript,
  }
}

export function recordingSummary(title: string, duration: number): string {
  return `${title} · ${formatDuration(duration)}`
}
