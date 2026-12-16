import { ArrowUpRight, AudioLines, Trash2, Video } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Meeting } from '../../types'
import { AvatarStack } from '../ui/Avatar'
import { StatusBadge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { Skeleton } from '../ui/Skeleton'
import { formatDate, formatDuration, formatTime, truncate } from '../../utils/format'

interface MeetingsTableProps {
  meetings: Meeting[]
  loading: boolean
  onDelete: (meeting: Meeting) => void
  onClearFilters: () => void
}

export function MeetingsTable({ meetings, loading, onDelete, onClearFilters }: MeetingsTableProps) {
  if (loading) {
    return (
      <div className="divide-y divide-line/70">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 px-5 py-5 sm:px-6">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-52" />
              <Skeleton className="h-2.5 w-32" />
            </div>
            <Skeleton className="hidden h-3 w-20 sm:block" />
            <Skeleton className="hidden h-3 w-14 sm:block" />
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="hidden h-3 w-40 xl:block" />
          </div>
        ))}
      </div>
    )
  }

  if (meetings.length === 0) {
    return (
      <EmptyState
        icon={Video}
        title="No meetings match these filters"
        description="Try a broader search, a longer date range, or reset the filters."
        action={
          <Button variant="secondary" size="sm" onClick={onClearFilters}>
            Clear filters
          </Button>
        }
      />
    )
  }

  return (
    <div>
      <div className="divide-y divide-line/70 lg:hidden">
        {meetings.map((meeting) => (
          <div key={meeting.id} className="px-5 py-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-paper-soft text-ink-muted">
                <AudioLines className="h-4 w-4" strokeWidth={1.7} />
              </span>
              <Link to={`/meetings/${meeting.id}`} className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-ink">{meeting.title}</p>
                <p className="mt-1 whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                  {formatDate(meeting.date)} · {formatTime(meeting.date)}
                </p>
              </Link>
              <StatusBadge status={meeting.status} />
            </div>

            <p className="mt-3 line-clamp-2 pl-12 text-[12px] leading-5 text-ink-muted">
              {truncate(meeting.summary, 110)}
            </p>

            <div className="mt-3 flex items-center justify-between gap-2 pl-12">
              <div className="flex min-w-0 items-center gap-2">
                <AvatarStack
                  names={meeting.participants.map((person) => person.name)}
                  max={3}
                  size="xs"
                />
                <span className="truncate text-[10px] text-ink-muted">
                  {meeting.participants.length} people · {formatDuration(meeting.duration)}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Link
                  to={`/meetings/${meeting.id}`}
                  className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-medium text-accent transition-colors hover:bg-accent-wash"
                >
                  Open
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
                <button
                  type="button"
                  onClick={() => onDelete(meeting)}
                  aria-label={`Delete ${meeting.title}`}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[880px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line/70">
              <th className="px-6 py-3 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                Meeting
              </th>
              <th className="px-3 py-3 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                Date
              </th>
              <th className="px-3 py-3 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                Length
              </th>
              <th className="px-3 py-3 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                Status
              </th>
              <th className="hidden px-3 py-3 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint xl:table-cell">
                Summary
              </th>
              <th className="px-6 py-3 text-right font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {meetings.map((meeting) => (
              <tr
                key={meeting.id}
                className="group border-b border-line/70 transition-colors last:border-0 hover:bg-paper-soft/70"
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-paper-soft text-ink-muted transition-colors group-hover:border-accent/20 group-hover:bg-accent-wash group-hover:text-accent">
                      <AudioLines className="h-4 w-4" strokeWidth={1.7} />
                    </span>
                    <div className="min-w-0">
                      <Link
                        to={`/meetings/${meeting.id}`}
                        className="block max-w-[250px] truncate text-[13px] font-medium text-ink transition-colors group-hover:text-accent-deep"
                      >
                        {meeting.title}
                      </Link>
                      <div className="mt-1 flex items-center gap-2">
                        <AvatarStack
                          names={meeting.participants.map((person) => person.name)}
                          max={2}
                          size="xs"
                        />
                        <span className="text-[10px] text-ink-muted">
                          {meeting.participants.length} people
                        </span>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap px-3 py-4">
                  <p className="text-[12px] text-ink-soft">{formatDate(meeting.date)}</p>
                  <p className="mt-0.5 font-mono text-[9.5px] text-ink-faint">
                    {formatTime(meeting.date)}
                  </p>
                </td>
                <td className="whitespace-nowrap px-3 py-4 font-mono text-[10.5px] text-ink-muted tabular">
                  {formatDuration(meeting.duration)}
                </td>
                <td className="px-3 py-4">
                  <StatusBadge status={meeting.status} />
                </td>
                <td className="hidden max-w-[250px] px-3 py-4 text-[11.5px] leading-5 text-ink-muted xl:table-cell">
                  {truncate(meeting.summary, 90)}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      to={`/meetings/${meeting.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink"
                    >
                      Open
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => onDelete(meeting)}
                      aria-label={`Delete ${meeting.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
