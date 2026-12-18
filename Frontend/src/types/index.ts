export type MeetingStatus = 'completed' | 'processing'

export type SummaryStatus = 'pending' | 'completed' | 'failed' | null

export type RecordingState = 'idle' | 'recording' | 'paused' | 'processing'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
  avatar: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface Participant {
  id: string
  name: string
  email?: string
  role?: string
}

export interface TranscriptLine {
  id: string
  speaker: string
  /** Offset from the start of the meeting, in seconds. */
  timestamp: number
  text: string
}

export interface ActionItem {
  id: string
  task: string
  /** Empty string when no assignee is set. */
  assignee: string
  /** ISO date string, or an empty string when no due date is set. */
  dueDate: string
  completed: boolean
  /** Whether the item was written by the AI summary pipeline or added by the user. */
  source?: 'manual' | 'ai'
}

export interface Meeting {
  id: string
  title: string
  /** ISO datetime string. */
  date: string
  /** Duration in seconds. */
  duration: number
  status: MeetingStatus
  participants: Participant[]
  summary: string
  keyPoints: string[]
  decisions: string[]
  actionItems: ActionItem[]
  notes: string
  transcript: TranscriptLine[]
  /** Backend-only summary bookkeeping exposed by the API. */
  summaryStatus?: SummaryStatus
  summaryProvider?: string | null
  summaryGeneratedAt?: string | null
}

export interface ActionItemWithMeeting extends ActionItem {
  meetingId: string
  meetingTitle: string
  meetingDate: string
}

export interface ActivityPoint {
  week: string
  meetings: number
  hours: number
}

export interface ProcessingStep {
  id: number
  label: string
  description: string
}
