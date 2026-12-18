import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowUpRight,
  CheckCircle2,
  FileQuestion,
  Gavel,
  ListChecks,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import type { BadgeTone } from '../components/ui/Badge'
import type { SummaryStatus } from '../types'
import { Card, CardHeader } from '../components/ui/Card'
import { Button, LinkButton } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { EmptyState } from '../components/ui/EmptyState'
import { MeetingHeader } from '../components/summary/MeetingHeader'
import { ActionItemCard } from '../components/summary/ActionItemCard'
import { NotesEditor } from '../components/summary/NotesEditor'
import { TranscriptSection } from '../components/summary/TranscriptSection'
import { useMeetings } from '../hooks/useMeetings'
import { useToast } from '../hooks/useToast'
import { meetingsApi } from '../lib/api'

const REGENERATE_POLL_MS = 500
const REGENERATE_TIMEOUT_MS = 30_000

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

type SummaryState = 'pending' | 'completed' | 'failed' | 'initial'

const SUMMARY_STATE: Record<
  SummaryState,
  { tone: BadgeTone; label: string; description: string }
> = {
  pending: {
    tone: 'warning',
    label: 'Generating',
    description: 'Meetly AI is writing a fresh summary from the transcript…',
  },
  completed: {
    tone: 'brand',
    label: 'Generated',
    description: 'Written by Meetly AI from the meeting transcript',
  },
  failed: {
    tone: 'danger',
    label: 'Generation failed',
    description:
      'The last AI summary attempt failed. Your transcript is intact — you can try again.',
  },
  initial: {
    tone: 'neutral',
    label: 'Initial summary',
    description:
      'Captured when the simulated recording finished. Regenerate to run the backend AI summariser over the transcript.',
  },
}

function summaryState(status: SummaryStatus | undefined): SummaryState {
  if (status === 'pending' || status === 'completed' || status === 'failed') return status
  return 'initial'
}

export function SummaryPage() {
  const { id } = useParams<{ id: string }>()
  const { getMeeting, toggleActionItem, refreshMeeting, loading } = useMeetings()
  const { toast } = useToast()
  const [regenerating, setRegenerating] = useState(false)
  const aliveRef = useRef(true)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  const meeting = id ? getMeeting(id) : undefined

  if (!meeting) {
    if (loading) {
      return (
        <Card className="mx-auto flex max-w-lg items-center justify-center gap-3 px-6 py-16 text-[13px] text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          Loading meeting…
        </Card>
      )
    }
    return (
      <Card className="mx-auto max-w-lg">
        <EmptyState
          icon={FileQuestion}
          title="Meeting not found"
          description="This meeting may have been deleted, or the link is incorrect."
          action={
            <LinkButton to="/meetings" variant="secondary">
              Back to meetings
            </LinkButton>
          }
        />
      </Card>
    )
  }

  const completedItems = meeting.actionItems.filter((item) => item.completed).length
  const pendingItems = meeting.actionItems.length - completedItems
  const status = SUMMARY_STATE[summaryState(meeting.summaryStatus)]
  const hasTranscript = meeting.transcript.length > 0

  const regenerate = async () => {
    if (!meeting || regenerating) return
    if (!hasTranscript) {
      toast('This meeting has no transcript to summarize.', 'info')
      return
    }

    const baseline = meeting.summaryGeneratedAt ?? null
    setRegenerating(true)
    try {
      await meetingsApi.regenerateSummary(meeting.id)
      const deadline = Date.now() + REGENERATE_TIMEOUT_MS
      let settled = false

      while (Date.now() < deadline) {
        await wait(REGENERATE_POLL_MS)
        if (!aliveRef.current) return
        const fresh = await refreshMeeting(meeting.id)
        if (!fresh) continue

        if (fresh.summaryStatus === 'failed') {
          toast('The AI summariser could not regenerate this summary. Please try again.', 'error')
          settled = true
          break
        }

        const generatedAt = fresh.summaryGeneratedAt ?? null
        if (fresh.summaryStatus === 'completed' && generatedAt && generatedAt !== baseline) {
          toast('Summary regenerated from the latest transcript.')
          settled = true
          break
        }
      }

      if (!settled && aliveRef.current) {
        toast('The summary is still processing. Reopen this meeting in a moment.', 'info')
      }
    } catch (error) {
      if (aliveRef.current) {
        toast(
          error instanceof Error ? error.message : 'Could not regenerate the summary.',
          'error',
        )
      }
    } finally {
      if (aliveRef.current) setRegenerating(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <MeetingHeader meeting={meeting} />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-line/70 px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-7 sm:py-6">
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-deep">
              {meeting.summaryStatus === 'pending' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-[24px] leading-tight tracking-[-0.02em] text-ink">
                  AI summary
                </h2>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              <p className="mt-1 text-[12.5px] leading-5 text-ink-muted">{status.description}</p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void regenerate()}
            disabled={regenerating || !hasTranscript}
            title={hasTranscript ? undefined : 'This meeting has no transcript to summarize'}
          >
            {regenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {regenerating ? 'Regenerating' : 'Regenerate'}
          </Button>
        </div>

        <div className="px-5 py-6 sm:px-7 sm:py-7">
          {meeting.summary.trim() ? (
            <p className="max-w-[68ch] text-[15px] leading-[1.85] text-ink-soft text-pretty">
              {meeting.summary}
            </p>
          ) : (
            <p className="max-w-[68ch] text-[13.5px] leading-6 text-ink-muted">
              No summary yet.{' '}
              {hasTranscript
                ? 'Use Regenerate to have the backend AI summariser write one from the transcript.'
                : 'Record a meeting with a transcript to generate one.'}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line/70 pt-4">
            {[
              `${meeting.transcript.length} transcript segments`,
              `${meeting.keyPoints.length} key points`,
              `${meeting.decisions.length} decisions`,
              `${meeting.actionItems.length} action items`,
            ].map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint"
              >
                <span className="h-1 w-1 rounded-full bg-accent/60" />
                {item}
              </span>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader icon={ListChecks} title="Key discussion points" />
          {meeting.keyPoints.length === 0 ? (
            <p className="px-5 py-5 text-[12.5px] text-ink-muted sm:px-6">
              No key points captured yet.
            </p>
          ) : (
            <ul className="space-y-3.5 px-5 py-5 sm:px-6">
              {meeting.keyPoints.map((point, index) => (
                <li key={point} className="flex gap-3">
                  <span className="mt-0.5 font-mono text-[10px] text-accent/70">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-[13px] leading-6 text-ink-soft">{point}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader icon={Gavel} title="Decisions made" />
          {meeting.decisions.length === 0 ? (
            <p className="px-5 py-5 text-[12.5px] text-ink-muted sm:px-6">
              No decisions recorded yet.
            </p>
          ) : (
            <ul className="space-y-3.5 px-5 py-5 sm:px-6">
              {meeting.decisions.map((decision) => (
                <li key={decision} className="flex gap-2.5">
                  <CheckCircle2 className="mt-1 h-3.5 w-3.5 shrink-0 text-success" />
                  <span className="text-[13px] leading-6 text-ink-soft">{decision}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Action items"
          description={`${pendingItems} pending · ${completedItems} completed`}
          action={
            <Link to="/action-items" className="link-arrow">
              Manage all
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        {meeting.actionItems.length === 0 ? (
          <EmptyState
            icon={Plus}
            title="No action items yet"
            description="Meetly did not detect follow-ups in this meeting."
          />
        ) : (
          <div className="grid gap-2.5 p-4 sm:grid-cols-2 sm:p-5">
            {meeting.actionItems.map((item) => (
              <ActionItemCard
                key={item.id}
                item={item}
                onToggle={() => void toggleActionItem(meeting.id, item.id)}
              />
            ))}
          </div>
        )}
      </Card>

      <NotesEditor meeting={meeting} />
      <TranscriptSection meeting={meeting} />
    </div>
  )
}
