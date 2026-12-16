import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { ActionItem, ActionItemWithMeeting, Meeting } from '../types'
import { seedMeetings } from '../data/meetings'

const STORAGE_KEY = 'meetly.meetings.v1'

interface MeetingsContextValue {
  meetings: Meeting[]
  actionItems: ActionItemWithMeeting[]
  getMeeting: (id: string) => Meeting | undefined
  addMeeting: (meeting: Meeting) => void
  updateMeeting: (id: string, patch: Partial<Meeting>) => void
  deleteMeeting: (id: string) => void
  toggleActionItem: (meetingId: string, itemId: string) => void
  updateActionItem: (meetingId: string, itemId: string, patch: Partial<ActionItem>) => void
  deleteActionItem: (meetingId: string, itemId: string) => void
  resetDemoData: () => void
}

const MeetingsContext = createContext<MeetingsContextValue | null>(null)

function isMeeting(value: unknown): value is Meeting {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<Meeting>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.date === 'string' &&
    Array.isArray(candidate.transcript) &&
    Array.isArray(candidate.actionItems)
  )
}

function loadMeetings(): Meeting[] {
  if (typeof window === 'undefined') return seedMeetings
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return seedMeetings
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return seedMeetings
    const valid = parsed.filter(isMeeting)
    return valid.length > 0 ? valid : seedMeetings
  } catch {
    return seedMeetings
  }
}

export function MeetingsProvider({ children }: { children: ReactNode }) {
  const [meetings, setMeetings] = useState<Meeting[]>(loadMeetings)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(meetings))
    } catch {
      // Storage can be unavailable in private browsing; the app still works in memory.
    }
  }, [meetings])

  const getMeeting = useCallback(
    (id: string) => meetings.find((meeting) => meeting.id === id),
    [meetings],
  )

  const addMeeting = useCallback((meeting: Meeting) => {
    setMeetings((prev) => [meeting, ...prev])
  }, [])

  const updateMeeting = useCallback((id: string, patch: Partial<Meeting>) => {
    setMeetings((prev) =>
      prev.map((meeting) => (meeting.id === id ? { ...meeting, ...patch } : meeting)),
    )
  }, [])

  const deleteMeeting = useCallback((id: string) => {
    setMeetings((prev) => prev.filter((meeting) => meeting.id !== id))
  }, [])

  const toggleActionItem = useCallback((meetingId: string, itemId: string) => {
    setMeetings((prev) =>
      prev.map((meeting) =>
        meeting.id === meetingId
          ? {
              ...meeting,
              actionItems: meeting.actionItems.map((item) =>
                item.id === itemId ? { ...item, completed: !item.completed } : item,
              ),
            }
          : meeting,
      ),
    )
  }, [])

  const updateActionItem = useCallback(
    (meetingId: string, itemId: string, patch: Partial<ActionItem>) => {
      setMeetings((prev) =>
        prev.map((meeting) =>
          meeting.id === meetingId
            ? {
                ...meeting,
                actionItems: meeting.actionItems.map((item) =>
                  item.id === itemId ? { ...item, ...patch } : item,
                ),
              }
            : meeting,
        ),
      )
    },
    [],
  )

  const deleteActionItem = useCallback((meetingId: string, itemId: string) => {
    setMeetings((prev) =>
      prev.map((meeting) =>
        meeting.id === meetingId
          ? { ...meeting, actionItems: meeting.actionItems.filter((item) => item.id !== itemId) }
          : meeting,
      ),
    )
  }, [])

  const resetDemoData = useCallback(() => {
    setMeetings(seedMeetings)
  }, [])

  const actionItems = useMemo<ActionItemWithMeeting[]>(
    () =>
      meetings
        .flatMap((meeting) =>
          meeting.actionItems.map((item) => ({
            ...item,
            meetingId: meeting.id,
            meetingTitle: meeting.title,
            meetingDate: meeting.date,
          })),
        )
        .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()),
    [meetings],
  )

  const value = useMemo<MeetingsContextValue>(
    () => ({
      meetings,
      actionItems,
      getMeeting,
      addMeeting,
      updateMeeting,
      deleteMeeting,
      toggleActionItem,
      updateActionItem,
      deleteActionItem,
      resetDemoData,
    }),
    [
      meetings,
      actionItems,
      getMeeting,
      addMeeting,
      updateMeeting,
      deleteMeeting,
      toggleActionItem,
      updateActionItem,
      deleteActionItem,
      resetDemoData,
    ],
  )

  return <MeetingsContext.Provider value={value}>{children}</MeetingsContext.Provider>
}

export function useMeetings(): MeetingsContextValue {
  const context = useContext(MeetingsContext)
  if (!context) throw new Error('useMeetings must be used inside MeetingsProvider')
  return context
}
