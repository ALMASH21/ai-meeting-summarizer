export type MeetingStatus = 'completed' | 'processing'

export type RecordingState = 'idle' | 'recording' | 'paused' | 'processing'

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
  assignee: string
  /** ISO date string. */
  dueDate: string
  completed: boolean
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
