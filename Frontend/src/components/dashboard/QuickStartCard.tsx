import { ArrowRight, Mic, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '../ui/Card'
import { buttonStyles } from '../ui/Button'

const WAVE = [10, 18, 26, 14, 32, 22, 38, 16, 28, 12, 24, 34, 18, 26, 14, 30, 20, 36, 16, 24]

export function QuickStartCard() {
  return (
    <Card className="relative flex h-full flex-col overflow-hidden border-accent/20 bg-accent-soft p-6 text-accent-deep sm:p-7">
      <div
        className="pointer-events-none absolute -right-6 bottom-0 flex items-end gap-1.5 opacity-[0.14]"
        aria-hidden
      >
        {WAVE.map((height, index) => (
          <span
            key={index}
            className="w-1.5 rounded-full bg-accent-deep"
            style={{ height: `${height * 2.4}px` }}
          />
        ))}
      </div>

      <div className="relative flex items-center gap-2">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-50" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
        </span>
        <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-accent-deep/70">
          Ready to record
        </span>
      </div>

      <h3 className="relative mt-5 font-serif text-[32px] leading-[1.02] tracking-[-0.02em] text-accent-deep">
        Capture your next meeting.
      </h3>
      <p className="relative mt-2.5 max-w-[32ch] text-[12.5px] leading-6 text-accent-deep/80">
        Record, transcribe and summarise in one pass. No bot joins, no manual notes.
      </p>

      <div className="relative mt-auto pt-7">
        <Link to="/record" className={buttonStyles('primary', 'lg', 'w-full')}>
          <Mic className="h-4 w-4" />
          Start recording
        </Link>
        <div className="mt-4 flex items-center justify-between text-[10.5px] text-accent-deep/80">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" />
            AI summary enabled
          </span>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1 font-medium transition-colors hover:text-accent-deep"
          >
            Preferences
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </Card>
  )
}
