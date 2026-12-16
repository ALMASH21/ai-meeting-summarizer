import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../utils/cn'

interface StatCardProps {
  label: string
  value: string
  icon: LucideIcon
  hint: string
  trend?: {
    value: string
    direction: 'up' | 'down'
    positive?: boolean
  }
  className?: string
}

export function StatCard({ label, value, icon: Icon, hint, trend, className }: StatCardProps) {
  return (
    <div className={cn('group relative flex flex-col justify-between gap-5 p-5 sm:p-6', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-[9.5px] uppercase leading-4 tracking-[0.14em] text-ink-faint">
          {label}
        </p>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-paper-soft text-ink-faint transition-colors duration-300 group-hover:border-accent/20 group-hover:bg-accent-wash group-hover:text-accent">
          <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
        </span>
      </div>
      <div>
        <p className="font-serif text-[40px] leading-none tracking-[-0.02em] text-ink tabular sm:text-[46px]">
          {value}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {trend ? (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-medium',
                trend.positive === false
                  ? 'border-danger/20 bg-danger-soft text-danger'
                  : 'border-success/20 bg-success-soft text-success',
              )}
            >
              {trend.direction === 'up' ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {trend.value}
            </span>
          ) : null}
          <span className="text-[11px] leading-4 text-ink-muted">{hint}</span>
        </div>
      </div>
    </div>
  )
}
