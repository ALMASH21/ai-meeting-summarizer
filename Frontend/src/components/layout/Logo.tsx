import { AudioLines } from 'lucide-react'

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-[11px] bg-ink text-paper-soft shadow-sm">
        <AudioLines className="h-[18px] w-[18px]" strokeWidth={2.1} />
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-accent ring-2 ring-paper" />
      </span>
      {compact ? null : (
        <span className="flex items-baseline gap-1.5">
          <span className="font-serif text-[25px] leading-none tracking-[-0.02em] text-ink">Meetly</span>
          <span className="rounded-full border border-line bg-surface px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            AI
          </span>
        </span>
      )}
    </div>
  )
}
