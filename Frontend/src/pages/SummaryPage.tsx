import { useState } from 'react'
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

export function SummaryPage() {
  const { id } = useParams<{ id: string }>()
  const { getMeeting, toggleActionItem } = useMeetings()
  const { toast } = useToast()
  const [regenerating, setRegenerating] = useState(false)

  const meeting = id ? getMeeting(id) : undefined

  if (!meeting) {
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

  const regenerate = () => {
    setRegenerating(true)
    window.setTimeout(() => {
      setRegenerating(false)
      toast('Summary regenerated from the latest transcript.')
    }, 1600)
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <MeetingHeader meeting={meeting} />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-line/70 px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-7 sm:py-6">
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-deep">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-[24px] leading-tight tracking-[-0.02em] text-ink">
                  AI summary
                </h2>
                <Badge tone="brand">Generated</Badge>
              </div>
              <p className="mt-1 text-[12.5px] leading-5 text-ink-muted">
                Written by Meetly AI from the meeting transcript
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={regenerate} disabled={regenerating}>
            {regenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {regenerating ? 'Regenerating' : 'Regenerate'}
          </Button>
        </div>

        <div className="px-5 py-6 sm:px-7 sm:py-7">
          <p className="max-w-[68ch] text-[15px] leading-[1.85] text-ink-soft text-pretty">
            {meeting.summary}
          </p>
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
        </Card>

        <Card>
          <CardHeader icon={Gavel} title="Decisions made" />
          <ul className="space-y-3.5 px-5 py-5 sm:px-6">
            {meeting.decisions.map((decision) => (
              <li key={decision} className="flex gap-2.5">
                <CheckCircle2 className="mt-1 h-3.5 w-3.5 shrink-0 text-success" />
                <span className="text-[13px] leading-6 text-ink-soft">{decision}</span>
              </li>
            ))}
          </ul>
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
                onToggle={() => toggleActionItem(meeting.id, item.id)}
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
