import { ArrowUpRight, CalendarClock, CheckSquare } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ActionItemWithMeeting } from '../../types'
import { Card, CardHeader } from '../ui/Card'
import { Checkbox } from '../ui/Field'
import { EmptyState } from '../ui/EmptyState'
import { cn } from '../../utils/cn'
import { dueLabel, isOverdue } from '../../utils/format'

interface UpcomingActionItemsProps {
  items: ActionItemWithMeeting[]
  onToggle: (meetingId: string, itemId: string) => Promise<boolean> | void
}

export function UpcomingActionItems({ items, onToggle }: UpcomingActionItemsProps) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Upcoming actions"
        description="Follow-ups assigned across your meetings"
        action={
          <Link to="/action-items" className="link-arrow">
            View all
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      {items.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="Nothing pending"
          description="Every action item is complete. Nice work."
          className="flex-1"
        />
      ) : (
        <ul className="flex-1 divide-y divide-line/70">
          {items.map((item) => {
            const overdue = isOverdue(item.dueDate, item.completed)
            return (
              <li key={item.id} className="flex items-start gap-3 px-5 py-4 sm:px-6">
                <div className="pt-0.5">
                  <Checkbox
                    checked={item.completed}
                    onChange={() => onToggle(item.meetingId, item.id)}
                    label={`Mark "${item.task}" complete`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'text-[12.5px] font-medium leading-5 text-ink',
                      item.completed && 'text-ink-faint line-through',
                    )}
                  >
                    {item.task}
                  </p>
                  <p className="mt-1 truncate text-[10.5px] text-ink-muted">
                    {item.assignee.trim() || 'Unassigned'} ·{' '}
                    <Link
                      to={`/meetings/${item.meetingId}`}
                      className="transition-colors hover:text-accent"
                    >
                      {item.meetingTitle}
                    </Link>
                  </p>
                </div>
                <span
                  className={cn(
                    'mt-0.5 inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.04em]',
                    overdue ? 'text-danger' : 'text-ink-faint',
                  )}
                >
                  <CalendarClock className="h-3 w-3" />
                  {dueLabel(item.dueDate, item.completed)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
