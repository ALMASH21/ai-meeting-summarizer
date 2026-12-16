import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../utils/cn'

interface PaginationProps {
  page: number
  pageSize: number
  totalItems: number
  onChange: (page: number) => void
}

export function Pagination({ page, pageSize, totalItems, onChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, totalItems)

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (value) => value === 1 || value === totalPages || Math.abs(value - page) <= 1,
  )

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/70 px-5 py-3.5 sm:px-6">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-faint">
        Showing <span className="text-ink">{start}</span>–<span className="text-ink">{end}</span> of{' '}
        <span className="text-ink">{totalItems}</span> meetings
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink-muted transition-colors hover:border-line-strong hover:text-ink disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        {pages.map((value, index) => {
          const previous = pages[index - 1]
          const gap = previous !== undefined && value - previous > 1
          return (
            <span key={value} className="flex items-center gap-1">
              {gap ? <span className="px-0.5 text-[11px] text-ink-faint">…</span> : null}
              <button
                type="button"
                onClick={() => onChange(value)}
                aria-label={`Page ${value}`}
                aria-current={value === page ? 'page' : undefined}
                className={cn(
                  'flex h-8 min-w-8 items-center justify-center rounded-full px-2 font-mono text-[10.5px] font-medium transition-colors',
                  value === page
                    ? 'bg-ink text-paper-soft'
                    : 'text-ink-muted hover:bg-ink/5 hover:text-ink',
                )}
              >
                {value}
              </button>
            </span>
          )
        })}

        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink-muted transition-colors hover:border-line-strong hover:text-ink disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
