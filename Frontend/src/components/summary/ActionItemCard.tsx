import { CalendarClock, CheckCircle2 } from 'lucide-react'
import type { ActionItem } from '../../types'
import { Avatar } from '../ui/Avatar'
import { Badge } from '../ui/Badge'
import { Checkbox } from '../ui/Field'
import { cn } from '../../utils/cn'
import { dueLabel, isOverdue } from '../../utils/format'

interface ActionItemCardProps {
  item: ActionItem
  onToggle: () => void
}

export function ActionItemCard({ item, onToggle }: ActionItemCardProps) {
  const overdue = isOverdue(item.dueDate, item.completed)
  const assigneeLabel = item.assignee.trim() || 'Unassigned'

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl border border-line bg-paper-soft/50 p-3.5 transition-colors hover:border-line-strong hover:bg-surface',
        item.completed && 'opacity-80',
      )}
    >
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
            'text-[13px] font-medium leading-5 text-ink transition-colors',
            item.completed && 'text-ink-faint line-through',
          )}
        >
          {item.task}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-ink-muted">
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
          {item.completed ? (
            <Badge tone="success">
              <CheckCircle2 className="h-2.5 w-2.5" />
              Completed
            </Badge>
          ) : null}
        </div>
      </div>
    </div>
  )
}
