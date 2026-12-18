import { ArrowUpRight, CalendarDays, Clock3, FileText, ListChecks, Mic } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '../components/ui/Card'
import { LinkButton } from '../components/ui/Button'
import { StatCard } from '../components/dashboard/StatCard'
import { ActivityChart } from '../components/dashboard/ActivityChart'
import { QuickStartCard } from '../components/dashboard/QuickStartCard'
import { RecentMeetingsTable } from '../components/dashboard/RecentMeetingsTable'
import { UpcomingActionItems } from '../components/dashboard/UpcomingActionItems'
import { useMeetings } from '../hooks/useMeetings'
import { useAuth } from '../hooks/useAuth'
import { buildActivitySeries } from '../utils/activity'
import { formatDate, formatDuration, greeting, isOverdue, relativeDay } from '../utils/format'

export function DashboardPage() {
  const { meetings, actionItems, toggleActionItem } = useMeetings()
  const { user } = useAuth()

  const completed = meetings.filter((meeting) => meeting.status === 'completed')
  const totalSeconds = meetings.reduce((total, meeting) => total + meeting.duration, 0)
  const hours = (totalSeconds / 3600).toFixed(1)
  const pending = actionItems.filter((item) => !item.completed)
  const overdue = pending.filter((item) => isOverdue(item.dueDate, false))
  const thisWeek = meetings.filter(
    (meeting) => Date.now() - new Date(meeting.date).getTime() < 7 * 24 * 60 * 60 * 1000,
  ).length
  const activity = buildActivitySeries(meetings)
  const firstName = user?.name.trim().split(/\s+/)[0] || 'there'
  const latest = meetings[0]

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Card className="relative overflow-hidden p-6 sm:p-8 lg:p-9">
          <div
            className="pointer-events-none absolute -right-10 top-1/2 hidden -translate-y-1/2 items-center gap-1.5 opacity-[0.05] lg:flex"
            aria-hidden
          >
            {[28, 54, 38, 76, 46, 92, 58, 34, 70, 44, 84, 30].map((height, index) => (
              <span
                key={index}
                className="w-2.5 rounded-full bg-ink"
                style={{ height: `${height * 1.6}px` }}
              />
            ))}
          </div>

          <p className="eyebrow flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5" />
            {formatDate(new Date().toISOString(), {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </p>
          <h1 className="mt-4 max-w-[16ch] font-serif text-[42px] leading-[0.98] tracking-[-0.025em] text-ink sm:text-[56px]">
            {greeting()}, <em className="italic text-accent">{firstName}.</em>
          </h1>
          <p className="mt-3.5 max-w-md text-[13px] leading-6 text-ink-muted text-pretty">
            Here is the shape of your week — {thisWeek} recent{' '}
            {thisWeek === 1 ? 'meeting' : 'meetings'}, {pending.length} open{' '}
            {pending.length === 1 ? 'follow-up' : 'follow-ups'}
            {overdue.length > 0 ? `, ${overdue.length} overdue` : ''} and every summary in one place.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <LinkButton to="/record">
              <Mic className="h-4 w-4" />
              Start a meeting
            </LinkButton>
            <LinkButton to="/meetings" variant="secondary">
              View meetings
            </LinkButton>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line/70 pt-4">
            {latest ? (
              <Link
                to={`/meetings/${latest.id}`}
                className="group inline-flex min-w-0 max-w-full items-center gap-2 text-[11.5px] text-ink-muted"
              >
                <span className="shrink-0 whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                  Last recording
                </span>
                <span className="min-w-0 max-w-[150px] truncate font-medium text-ink transition-colors group-hover:text-accent-deep sm:max-w-[220px]">
                  {latest.title}
                </span>
                <span className="shrink-0 whitespace-nowrap font-mono text-[9.5px] text-ink-faint">
                  {relativeDay(latest.date)}
                </span>
                <ArrowUpRight className="h-3 w-3 shrink-0 text-ink-faint transition-colors group-hover:text-accent" />
              </Link>
            ) : (
              <span className="text-[11.5px] text-ink-muted">No recordings yet.</span>
            )}
            <span className="hidden h-3 w-px bg-line sm:block" />
            <span className="text-[11.5px] text-ink-muted">
              <span className="font-medium text-ink">{formatDuration(totalSeconds)}</span> captured all time
            </span>
          </div>
        </Card>

        <QuickStartCard />
      </div>

      <Card className="grid grid-cols-2 divide-x divide-y divide-line overflow-hidden lg:grid-cols-4 lg:divide-y-0">
        <StatCard
          label="Total meetings"
          value={String(meetings.length)}
          icon={CalendarDays}
          hint={`${thisWeek} in the last 7 days`}
        />
        <StatCard
          label="Hours recorded"
          value={`${hours}h`}
          icon={Clock3}
          hint={`Across ${meetings.length} conversations`}
        />
        <StatCard
          label="Summaries"
          value={String(completed.length)}
          icon={FileText}
          hint="Auto-written by Meetly"
        />
        <StatCard
          label="Pending actions"
          value={String(pending.length)}
          icon={ListChecks}
          hint={overdue.length > 0 ? 'Needs attention' : 'All on track'}
          trend={
            overdue.length > 0
              ? { value: `${overdue.length} overdue`, direction: 'up', positive: false }
              : undefined
          }
        />
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <ActivityChart data={activity} />
        </div>
        <div className="min-w-0">
          <UpcomingActionItems items={pending.slice(0, 5)} onToggle={toggleActionItem} />
        </div>
      </div>

      <RecentMeetingsTable meetings={meetings.slice(0, 5)} />
    </div>
  )
}
