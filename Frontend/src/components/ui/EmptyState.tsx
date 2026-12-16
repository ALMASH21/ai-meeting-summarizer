import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-16 text-center', className)}>
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-line bg-paper-soft text-ink-muted">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-serif text-[24px] leading-tight tracking-[-0.02em] text-ink">{title}</h3>
      {description ? (
        <p className="mt-2 max-w-sm text-[13px] leading-6 text-ink-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  )
}
