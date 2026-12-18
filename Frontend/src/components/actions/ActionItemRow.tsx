import { CalendarClock, Pencil, Video } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ActionItemWithMeeting } from '../../types'
import { Avatar } from '../ui/Avatar'
import { Badge } from '../ui/Badge'
import { Checkbox } from '../ui/Field'
import { cn } from '../../utils/cn'
import { dueLabel, isOverdue } from '../../utils/format'

interface ActionItemRowProps {
  item: ActionItemWithMeeting
  onToggle: () => void
  onEdit: () => void
}

export function ActionItemRow({ item, onToggle, onEdit }: ActionItemRowProps) {
  const overdue = isOverdue(item.dueDate, item.completed)
  const assigneeLabel = item.assignee.trim() || 'Unassigned'

  return (
    <div className="group flex items-start gap-3 px-5 py-4 transition-colors hover:bg-paper-soft/60 sm:px-6">
      <div className="pt-0.5">
        <Checkbox
          checked={item.completed}
          onChange={onToggle}
          label={`Mark "${item.task}" complete`}
        />
      </div>

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'text-[13px] font-medium leading-5 text-ink',
            item.completed && 'text-ink-faint line-through',
          )}
        >
          {item.task}
        </p>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-ink-muted">
          <Link
            to={`/meetings/${item.meetingId}`}
            className="inline-flex max-w-[240px] items-center gap-1 truncate transition-colors hover:text-accent"
          >
            <Video className="h-3 w-3 shrink-0 text-ink-faint" />
            <span className="truncate">{item.meetingTitle}</span>
          </Link>

          <span className="inline-flex items-center gap-1.5">
            <Avatar name={assigneeLabel} size="xs" />
            {assigneeLabel}
          </span>

          <span
            className={cn(
              'inline-flex items-center gap-1',
              overdue ? 'font-medium text-danger' : 'text-ink-muted',
            )}
          >
            <CalendarClock className="h-3 w-3" />
            {dueLabel(item.dueDate, item.completed)}
          </span>

          {overdue ? <Badge tone="danger">Overdue</Badge> : null}
          {item.completed ? <Badge tone="success">Completed</Badge> : null}
        </div>
      </div>

      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit "${item.task}"`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-transparent text-ink-faint transition-colors hover:border-line hover:bg-surface hover:text-ink focus-visible:border-line focus-visible:bg-surface focus-visible:text-ink"
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
