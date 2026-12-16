import type { HTMLAttributes } from 'react'
import { cn } from '../../utils/cn'
import type { MeetingStatus } from '../../types'

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'

const TONES: Record<BadgeTone, string> = {
  neutral: 'border-line bg-paper-soft text-ink-muted',
  brand: 'border-accent/20 bg-accent-wash text-accent-deep',
  success: 'border-success/20 bg-success-soft text-success',
  warning: 'border-warning/20 bg-warning-soft text-warning',
  danger: 'border-danger/20 bg-danger-soft text-danger',
  info: 'border-info/20 bg-info-soft text-info',
}

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
}

export function Badge({ tone = 'neutral', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium leading-4 tracking-[0.01em]',
        TONES[tone],
        className,
      )}
      {...props}
    />
  )
}

export function StatusBadge({ status }: { status: MeetingStatus }) {
  if (status === 'processing') {
    return (
      <Badge tone="warning">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-warning" />
        Processing
      </Badge>
    )
  }
  return (
    <Badge tone="success">
      <span className="h-1.5 w-1.5 rounded-full bg-success" />
      Completed
    </Badge>
  )
}
