import { CheckCircle2, Circle, Loader2, Sparkles } from 'lucide-react'
import { Card } from '../ui/Card'
import { PROCESSING_STEPS } from '../../data/recording'
import { formatDuration } from '../../utils/format'
import { cn } from '../../utils/cn'

interface ProcessingScreenProps {
  title: string
  duration: number
  stepIndex: number
}

export function ProcessingScreen({ title, duration, stepIndex }: ProcessingScreenProps) {
  const progress = Math.min(100, Math.round((stepIndex / PROCESSING_STEPS.length) * 100))

  return (
    <div className="mx-auto w-full max-w-lg py-6 sm:py-12">
      <Card className="overflow-hidden">
        <div className="border-b border-line/70 px-6 pb-7 pt-9 text-center sm:px-8">
          <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-accent-soft">
            <span className="absolute inset-0 animate-pulse-ring rounded-full bg-accent/25" />
            <Sparkles className="relative h-6 w-6 text-accent-deep" />
          </div>
          <p className="eyebrow mt-6">Processing</p>
          <h2 className="mt-2 font-serif text-[30px] leading-[1.05] tracking-[-0.02em] text-ink">
            Creating your meeting summary
          </h2>
          <p className="mt-2 truncate text-[12.5px] text-ink-muted">
            {title} · {formatDuration(duration)}
          </p>
        </div>

        <div className="px-6 pb-7 pt-6 sm:px-8">
          <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
            <span>Progress</span>
            <span className="text-ink">{progress}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-deep">
            <div
              className="h-full rounded-full bg-accent transition-all duration-700 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          <ul className="mt-7 space-y-4">
            {PROCESSING_STEPS.map((step) => {
              const done = stepIndex >= step.id
              const active = stepIndex === step.id - 1
              return (
                <li key={step.id} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 text-success" />
                    ) : active ? (
                      <Loader2 className="h-4 w-4 animate-spin text-accent" />
                    ) : (
                      <Circle className="h-4 w-4 text-line-strong" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-[13px] font-medium',
                        done || active ? 'text-ink' : 'text-ink-faint',
                      )}
                    >
                      {step.label}
                    </p>
                    <p
                      className={cn(
                        'mt-0.5 text-[11px] leading-4',
                        done || active ? 'text-ink-muted' : 'text-ink-faint/70',
                      )}
                    >
                      {step.description}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'mt-0.5 shrink-0 font-mono text-[9px] uppercase tracking-[0.08em]',
                      done ? 'text-success' : active ? 'text-accent' : 'text-ink-faint',
                    )}
                  >
                    {done ? 'Done' : active ? 'Running' : 'Queued'}
                  </span>
                </li>
              )
            })}
          </ul>

          <p className="mt-7 rounded-xl border border-line bg-paper-soft px-4 py-3 text-center text-[11px] leading-5 text-ink-muted">
            This usually takes a few seconds. Keep this tab open — you’ll be taken to the summary
            when it’s ready.
          </p>
        </div>
      </Card>
    </div>
  )
}
