import { ArrowUpRight, ChevronRight, Video } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Meeting } from '../../types'
import { Card, CardHeader } from '../ui/Card'
import { AvatarStack } from '../ui/Avatar'
import { StatusBadge } from '../ui/Badge'
import { EmptyState } from '../ui/EmptyState'
import { formatDuration, formatTime, relativeDay } from '../../utils/format'

export function RecentMeetingsTable({ meetings }: { meetings: Meeting[] }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Recent meetings"
        description="Your latest recorded conversations"
        action={
          <Link to="/meetings" className="link-arrow">
            View all
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      {meetings.length === 0 ? (
        <EmptyState
          icon={Video}
          title="No meetings yet"
          description="Start your first recording and Meetly will take care of the notes."
        />
      ) : (
        <>
          <div className="divide-y divide-line/70 sm:hidden">
            {meetings.map((meeting) => (
              <Link
                key={meeting.id}
                to={`/meetings/${meeting.id}`}
                className="flex items-center gap-3 px-5 py-4 transition-colors active:bg-paper-soft"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink">{meeting.title}</p>
                  <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-faint">
                    {relativeDay(meeting.date)} · {formatTime(meeting.date)} ·{' '}
                    {formatDuration(meeting.duration)}
                  </p>
                </div>
                <StatusBadge status={meeting.status} />
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" />
              </Link>
            ))}
          </div>

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/70">
                  <th className="px-6 py-3 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                    Meeting
                  </th>
                  <th className="px-3 py-3 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                    People
                  </th>
                  <th className="px-3 py-3 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                    Length
                  </th>
                  <th className="px-3 py-3 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                    Status
                  </th>
                  <th className="w-10 px-6 py-3" />
                </tr>
              </thead>
              <tbody>
                {meetings.map((meeting) => (
                  <tr
                    key={meeting.id}
                    className="group border-b border-line/70 transition-colors last:border-0 hover:bg-paper-soft/70"
                  >
                    <td className="px-6 py-4">
                      <Link to={`/meetings/${meeting.id}`} className="block">
                        <p className="max-w-[320px] truncate text-[13px] font-medium text-ink transition-colors group-hover:text-accent-deep">
                          {meeting.title}
                        </p>
                        <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-faint">
                          {relativeDay(meeting.date)} · {formatTime(meeting.date)}
                        </p>
                      </Link>
                    </td>
                    <td className="px-3 py-4">
                      <AvatarStack names={meeting.participants.map((person) => person.name)} max={3} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 font-mono text-[10.5px] text-ink-muted tabular">
                      {formatDuration(meeting.duration)}
                    </td>
                    <td className="px-3 py-4">
                      <StatusBadge status={meeting.status} />
                    </td>
                    <td className="px-6 py-4">
                      <Link
                        to={`/meetings/${meeting.id}`}
                        aria-label={`Open ${meeting.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-surface hover:text-ink"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  )
}
