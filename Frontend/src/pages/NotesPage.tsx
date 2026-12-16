import { useMemo, useState } from 'react'
import { ArrowUpRight, Mic, NotebookPen, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '../components/ui/Card'
import { LinkButton } from '../components/ui/Button'
import { SearchInput } from '../components/ui/Field'
import { Badge } from '../components/ui/Badge'
import { AvatarStack } from '../components/ui/Avatar'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/layout/PageHeader'
import { useMeetings } from '../hooks/useMeetings'
import { formatDate, truncate } from '../utils/format'

export function NotesPage() {
  const { meetings } = useMeetings()
  const [query, setQuery] = useState('')

  const notes = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return meetings
      .filter((meeting) => meeting.status === 'completed')
      .filter((meeting) => {
        if (!needle) return true
        return `${meeting.title} ${meeting.summary} ${meeting.keyPoints.join(' ')}`
          .toLowerCase()
          .includes(needle)
      })
  }, [meetings, query])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Knowledge base"
        title="AI notes"
        description="Every summary Meetly has written for you, kept in one calm, searchable library."
        actions={
          <LinkButton to="/record">
            <Mic className="h-4 w-4" />
            Record a meeting
          </LinkButton>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search notes by topic or keyword"
          className="w-full sm:max-w-sm"
        />
        <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
          {notes.length} {notes.length === 1 ? 'note' : 'notes'}
        </p>
      </div>

      {notes.length === 0 ? (
        <Card>
          <EmptyState
            icon={NotebookPen}
            title={query ? 'No notes match your search' : 'No AI notes yet'}
            description={
              query
                ? 'Try a different keyword, or clear the search to see every note.'
                : 'Record a meeting and Meetly will write the summary for you.'
            }
            action={
              query ? undefined : (
                <LinkButton to="/record" size="sm">
                  Start recording
                </LinkButton>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {notes.map((meeting, index) => (
            <Link
              key={meeting.id}
              to={`/meetings/${meeting.id}`}
              className="group flex flex-col rounded-card border border-line bg-surface p-5 shadow-card card-hover sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-accent">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI summary
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                  {formatDate(meeting.date)}
                </span>
              </div>

              <div className="mt-3 flex items-start gap-2">
                <span className="mt-1.5 font-mono text-[10px] text-ink-faint">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h2 className="line-clamp-2 font-serif text-[24px] leading-[1.1] tracking-[-0.02em] text-ink transition-colors group-hover:text-accent-deep">
                  {meeting.title}
                </h2>
              </div>

              <p className="mt-3 line-clamp-3 min-h-[60px] text-[12.5px] leading-6 text-ink-muted">
                {truncate(meeting.summary, 190)}
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {meeting.keyPoints.slice(0, 2).map((point) => (
                  <Badge key={point} tone="neutral" className="max-w-full truncate">
                    {truncate(point, 42)}
                  </Badge>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-line/70 pt-4">
                <div className="flex items-center gap-2">
                  <AvatarStack
                    names={meeting.participants.map((person) => person.name)}
                    max={3}
                    size="xs"
                  />
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                    {meeting.actionItems.length} action items
                  </span>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 text-ink-faint transition-colors group-hover:text-accent" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
