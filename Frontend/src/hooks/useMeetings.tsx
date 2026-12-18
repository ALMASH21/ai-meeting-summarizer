import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { ActionItem, ActionItemWithMeeting, Meeting } from '../types'
import { meetingsApi } from '../lib/api'
import type {
  ActionItemCreateInput,
  ActionItemUpdateInput,
  MeetingCreateInput,
  MeetingUpdateInput,
} from '../lib/api'
import { useToast } from './useToast'

const PAGE_LIMIT = 100
const MAX_PAGES = 100

interface MeetingsContextValue {
  meetings: Meeting[]
  actionItems: ActionItemWithMeeting[]
  loading: boolean
  loadError: string | null
  getMeeting: (id: string) => Meeting | undefined
  addMeeting: (meeting: Meeting) => Promise<Meeting | null>
  updateMeeting: (id: string, patch: Partial<Meeting>) => Promise<Meeting | null>
  deleteMeeting: (id: string) => Promise<boolean>
  toggleActionItem: (meetingId: string, itemId: string) => Promise<boolean>
  updateActionItem: (
    meetingId: string,
    itemId: string,
    patch: Partial<ActionItem>,
  ) => Promise<boolean>
  deleteActionItem: (meetingId: string, itemId: string) => Promise<boolean>
  refreshMeeting: (id: string) => Promise<Meeting | null>
  reloadMeetings: () => Promise<void>
}

const MeetingsContext = createContext<MeetingsContextValue | null>(null)

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

function sortMeetings(list: Meeting[]): Meeting[] {
  return [...list].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
}

function replaceMeeting(list: Meeting[], next: Meeting): Meeting[] {
  const exists = list.some((meeting) => meeting.id === next.id)
  const merged = exists
    ? list.map((meeting) => (meeting.id === next.id ? next : meeting))
    : [next, ...list]
  return sortMeetings(merged)
}

function toCreatePayload(meeting: Meeting): MeetingCreateInput {
  return {
    title: meeting.title,
    date: meeting.date,
    duration: meeting.duration,
    status: meeting.status,
    participants: meeting.participants,
    summary: meeting.summary,
    keyPoints: meeting.keyPoints,
    decisions: meeting.decisions,
    notes: meeting.notes,
    transcript: meeting.transcript,
  }
}

function toUpdatePayload(patch: Partial<Meeting>): MeetingUpdateInput {
  const payload: MeetingUpdateInput = {}
  if (patch.title !== undefined) payload.title = patch.title
  if (patch.date !== undefined) payload.date = patch.date
  if (patch.duration !== undefined) payload.duration = patch.duration
  if (patch.status !== undefined) payload.status = patch.status
  if (patch.participants !== undefined) payload.participants = patch.participants
  if (patch.summary !== undefined) payload.summary = patch.summary
  if (patch.keyPoints !== undefined) payload.keyPoints = patch.keyPoints
  if (patch.decisions !== undefined) payload.decisions = patch.decisions
  if (patch.notes !== undefined) payload.notes = patch.notes
  if (patch.transcript !== undefined) payload.transcript = patch.transcript
  return payload
}

/** Keys of a `Meeting` patch that can be rolled back cleanly after a failed PATCH. */
function revertMeetingPatch(previous: Meeting, patch: Partial<Meeting>): Partial<Meeting> {
  const revert: Partial<Meeting> = {}
  const keys: Array<keyof MeetingUpdateInput> = [
    'title',
    'date',
    'duration',
    'status',
    'participants',
    'summary',
    'keyPoints',
    'decisions',
    'notes',
    'transcript',
  ]
  for (const key of keys) {
    if (patch[key] !== undefined) {
      ;(revert as Record<string, unknown>)[key] = previous[key]
    }
  }
  return revert
}

function toActionItemCreateInput(item: ActionItem): ActionItemCreateInput {
  return {
    task: item.task,
    assignee: item.assignee.trim() ? item.assignee : null,
    dueDate: item.dueDate ? item.dueDate : null,
    completed: item.completed,
  }
}

function toActionItemUpdatePayload(patch: Partial<ActionItem>): ActionItemUpdateInput {
  const payload: ActionItemUpdateInput = {}
  if (patch.task !== undefined) payload.task = patch.task
  if (patch.assignee !== undefined) {
    payload.assignee = patch.assignee.trim() ? patch.assignee : null
  }
  if (patch.dueDate !== undefined) payload.dueDate = patch.dueDate ? patch.dueDate : null
  if (patch.completed !== undefined) payload.completed = patch.completed
  return payload
}

function findActionItem(
  meetings: Meeting[],
  meetingId: string,
  itemId: string,
): { meeting: Meeting; item: ActionItem } | null {
  const meeting = meetings.find((entry) => entry.id === meetingId)
  const item = meeting?.actionItems.find((entry) => entry.id === itemId)
  return meeting && item ? { meeting, item } : null
}

export function MeetingsProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast()
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Mutations read the latest list from the ref so back-to-back optimistic
  // updates never race against a stale render closure.
  const meetingsRef = useRef<Meeting[]>([])
  const loadingRef = useRef(false)

  const applyMeetings = useCallback((next: Meeting[]) => {
    meetingsRef.current = next
    setMeetings(next)
  }, [])

  const patchMeeting = useCallback(
    (meetingId: string, updater: (meeting: Meeting) => Meeting) => {
      applyMeetings(
        meetingsRef.current.map((meeting) =>
          meeting.id === meetingId ? updater(meeting) : meeting,
        ),
      )
    },
    [applyMeetings],
  )

  const replaceActionItem = useCallback(
    (meetingId: string, itemId: string, next: ActionItem) => {
      patchMeeting(meetingId, (meeting) => ({
        ...meeting,
        actionItems: meeting.actionItems.map((item) => (item.id === itemId ? next : item)),
      }))
    },
    [patchMeeting],
  )

  const reloadMeetings = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    setLoadError(null)
    try {
      const collected: Meeting[] = []
      let page = 1
      for (let guard = 0; guard < MAX_PAGES; guard += 1) {
        const { meetings: batch, meta } = await meetingsApi.list({
          page,
          limit: PAGE_LIMIT,
          sort: 'newest',
        })
        collected.push(...batch)
        if (!meta.hasMore || batch.length === 0 || page >= meta.totalPages) break
        page += 1
      }

      const seen = new Set<string>()
      const unique = collected.filter((meeting) => {
        if (seen.has(meeting.id)) return false
        seen.add(meeting.id)
        return true
      })
      applyMeetings(sortMeetings(unique))
    } catch (error) {
      const message = errorMessage(error, 'Could not load your meetings.')
      setLoadError(message)
      toast(message, 'error')
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [applyMeetings, toast])

  useEffect(() => {
    void reloadMeetings()
  }, [reloadMeetings])

  const getMeeting = useCallback(
    (id: string) => meetings.find((meeting) => meeting.id === id),
    [meetings],
  )

  const addMeeting = useCallback(
    async (meeting: Meeting): Promise<Meeting | null> => {
      try {
        const created = await meetingsApi.create(toCreatePayload(meeting))
        const savedItems: ActionItem[] = []

        for (const item of meeting.actionItems) {
          try {
            const saved = await meetingsApi.addActionItem(
              created.id,
              toActionItemCreateInput(item),
            )
            savedItems.push(saved)
          } catch (error) {
            toast(errorMessage(error, 'Could not save an action item.'), 'error')
          }
        }

        let saved: Meeting = { ...created, actionItems: savedItems }
        // Re-read the aggregate so ids, defaults, and the action-item list come
        // from the server; if that follow-up read fails, keep the composed copy.
        try {
          saved = await meetingsApi.get(created.id)
        } catch {
          // Keep the meeting returned by POST plus the action items we created.
        }

        applyMeetings(sortMeetings([saved, ...meetingsRef.current.filter((m) => m.id !== saved.id)]))
        return saved
      } catch (error) {
        toast(errorMessage(error, 'Could not save the meeting.'), 'error')
        return null
      }
    },
    [applyMeetings, toast],
  )

  const updateMeeting = useCallback(
    async (id: string, patch: Partial<Meeting>): Promise<Meeting | null> => {
      const previous = meetingsRef.current.find((meeting) => meeting.id === id)
      if (!previous) {
        toast('That meeting is no longer in your library.', 'error')
        return null
      }

      const payload = toUpdatePayload(patch)
      if (Object.keys(payload).length === 0) return previous

      patchMeeting(id, (meeting) => ({ ...meeting, ...patch }))
      try {
        const updated = await meetingsApi.update(id, payload)
        applyMeetings(replaceMeeting(meetingsRef.current, updated))
        return updated
      } catch (error) {
        const revert = revertMeetingPatch(previous, patch)
        patchMeeting(id, (meeting) => ({ ...meeting, ...revert }))
        toast(errorMessage(error, 'Could not update the meeting.'), 'error')
        return null
      }
    },
    [applyMeetings, patchMeeting, toast],
  )

  const deleteMeeting = useCallback(
    async (id: string): Promise<boolean> => {
      const removed = meetingsRef.current.find((meeting) => meeting.id === id)
      if (!removed) return false

      applyMeetings(meetingsRef.current.filter((meeting) => meeting.id !== id))
      try {
        await meetingsApi.remove(id)
        return true
      } catch (error) {
        applyMeetings(
          sortMeetings([
            ...meetingsRef.current.filter((meeting) => meeting.id !== id),
            removed,
          ]),
        )
        toast(errorMessage(error, 'Could not delete the meeting.'), 'error')
        return false
      }
    },
    [applyMeetings, toast],
  )

  const toggleActionItem = useCallback(
    async (meetingId: string, itemId: string): Promise<boolean> => {
      const found = findActionItem(meetingsRef.current, meetingId, itemId)
      if (!found) return false

      const previousCompleted = found.item.completed
      const nextCompleted = !previousCompleted
      patchMeeting(meetingId, (meeting) => ({
        ...meeting,
        actionItems: meeting.actionItems.map((item) =>
          item.id === itemId ? { ...item, completed: nextCompleted } : item,
        ),
      }))

      try {
        const updated = await meetingsApi.updateActionItem(meetingId, itemId, {
          completed: nextCompleted,
        })
        replaceActionItem(meetingId, itemId, updated)
        return true
      } catch (error) {
        patchMeeting(meetingId, (meeting) => ({
          ...meeting,
          actionItems: meeting.actionItems.map((item) =>
            item.id === itemId ? { ...item, completed: previousCompleted } : item,
          ),
        }))
        toast(errorMessage(error, 'Could not update the action item.'), 'error')
        return false
      }
    },
    [patchMeeting, replaceActionItem, toast],
  )

  const updateActionItem = useCallback(
    async (
      meetingId: string,
      itemId: string,
      patch: Partial<ActionItem>,
    ): Promise<boolean> => {
      const found = findActionItem(meetingsRef.current, meetingId, itemId)
      if (!found) return false

      const payload = toActionItemUpdatePayload(patch)
      if (Object.keys(payload).length === 0) return true

      const previousItem = found.item
      replaceActionItem(meetingId, itemId, { ...previousItem, ...patch })
      try {
        const updated = await meetingsApi.updateActionItem(meetingId, itemId, payload)
        replaceActionItem(meetingId, itemId, updated)
        return true
      } catch (error) {
        replaceActionItem(meetingId, itemId, previousItem)
        toast(errorMessage(error, 'Could not update the action item.'), 'error')
        return false
      }
    },
    [replaceActionItem, toast],
  )

  const deleteActionItem = useCallback(
    async (meetingId: string, itemId: string): Promise<boolean> => {
      const found = findActionItem(meetingsRef.current, meetingId, itemId)
      if (!found) return false

      const previousItems = found.meeting.actionItems
      patchMeeting(meetingId, (meeting) => ({
        ...meeting,
        actionItems: meeting.actionItems.filter((item) => item.id !== itemId),
      }))

      try {
        await meetingsApi.deleteActionItem(meetingId, itemId)
        return true
      } catch (error) {
        patchMeeting(meetingId, (meeting) => ({ ...meeting, actionItems: previousItems }))
        toast(errorMessage(error, 'Could not delete the action item.'), 'error')
        return false
      }
    },
    [patchMeeting, toast],
  )

  const refreshMeeting = useCallback(
    async (id: string): Promise<Meeting | null> => {
      try {
        const fresh = await meetingsApi.get(id)
        applyMeetings(replaceMeeting(meetingsRef.current, fresh))
        return fresh
      } catch {
        return null
      }
    },
    [applyMeetings],
  )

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
        .sort((a, b) => {
          const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY
          const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY
          if (aTime === bTime) return 0
          return aTime - bTime
        }),
    [meetings],
  )

  const value = useMemo<MeetingsContextValue>(
    () => ({
      meetings,
      actionItems,
      loading,
      loadError,
      getMeeting,
      addMeeting,
      updateMeeting,
      deleteMeeting,
      toggleActionItem,
      updateActionItem,
      deleteActionItem,
      refreshMeeting,
      reloadMeetings,
    }),
    [
      meetings,
      actionItems,
      loading,
      loadError,
      getMeeting,
      addMeeting,
      updateMeeting,
      deleteMeeting,
      toggleActionItem,
      updateActionItem,
      deleteActionItem,
      refreshMeeting,
      reloadMeetings,
    ],
  )

  return <MeetingsContext.Provider value={value}>{children}</MeetingsContext.Provider>
}

export function useMeetings(): MeetingsContextValue {
  const context = useContext(MeetingsContext)
  if (!context) throw new Error('useMeetings must be used inside MeetingsProvider')
  return context
}
