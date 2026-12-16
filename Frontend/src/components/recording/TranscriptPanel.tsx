import { useEffect, useMemo, useRef, useState } from 'react'
import { AudioLines, SearchX } from 'lucide-react'
import type { RecordingState, TranscriptLine } from '../../types'
import { Card } from '../ui/Card'
import { SearchInput, Switch } from '../ui/Field'
import { EmptyState } from '../ui/EmptyState'
import { Avatar } from '../ui/Avatar'
import { HighlightedText } from '../ui/HighlightedText'
import { cn } from '../../utils/cn'
import { formatTimestamp } from '../../utils/format'

interface TranscriptPanelProps {
  lines: TranscriptLine[]
  state: RecordingState
}

export function TranscriptPanel({ lines, state }: TranscriptPanelProps) {
  const [query, setQuery] = useState('')
  const [autoScroll, setAutoScroll] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) return lines
    return lines.filter(
      (line) =>
        line.text.toLowerCase().includes(trimmed) || line.speaker.toLowerCase().includes(trimmed),
    )
  }, [lines, query])

  useEffect(() => {
    if (!autoScroll) return
    const node = scrollRef.current
    if (!node) return
    node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
  }, [lines, autoScroll])

  const isLive = state === 'recording'
  const isPaused = state === 'paused'

  return (
    <Card className="flex h-[560px] flex-col overflow-hidden lg:h-[calc(100vh-200px)] lg:min-h-[560px]">
      <div className="border-b border-line/70 px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="font-serif text-[22px] leading-tight tracking-[-0.015em] text-ink">
              Live transcript
            </h2>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em]',
                isLive
                  ? 'border-danger/20 bg-danger-soft text-danger'
                  : isPaused
                    ? 'border-warning/20 bg-warning-soft text-warning'
                    : 'border-line bg-paper-soft text-ink-muted',
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isLive
                    ? 'animate-pulse bg-danger'
                    : isPaused
                      ? 'bg-warning'
                      : 'bg-ink-faint',
                )}
              />
              {isLive ? 'Live' : isPaused ? 'Paused' : 'Standby'}
            </span>
          </div>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-faint">
            {lines.length} segments
          </span>
        </div>

        <div className="mt-3.5 flex items-center gap-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search transcript"
            className="flex-1"
          />
          <label className="flex shrink-0 cursor-pointer items-center gap-2 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted">
            Auto-scroll
            <Switch checked={autoScroll} onChange={setAutoScroll} label="Toggle auto-scroll" />
          </label>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {lines.length === 0 ? (
          <EmptyState
            icon={AudioLines}
            title="Waiting for audio"
            description="Start recording and the transcript will appear here in real time."
            className="h-full justify-center py-0"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No matches"
            description={`Nothing in the transcript matches “${query}”.`}
            className="h-full justify-center py-0"
          />
        ) : (
          filtered.map((line) => (
            <div key={line.id} className="flex animate-fade-in gap-2.5">
              <Avatar name={line.speaker} size="sm" className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-[12px] font-semibold text-ink">{line.speaker}</span>
                  <span className="font-mono text-[9.5px] text-ink-faint">
                    {formatTimestamp(line.timestamp)}
                  </span>
                </div>
                <p className="mt-1 text-[13px] leading-6 text-ink-soft">
                  <HighlightedText text={line.text} query={query} />
                </p>
              </div>
            </div>
          ))
        )}

        {isLive ? (
          <div className="flex items-center gap-2 pl-9 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
            <span className="flex gap-0.5">
              <span className="h-2.5 w-0.5 animate-pulse rounded-full bg-accent/60" />
              <span className="h-3 w-0.5 animate-pulse rounded-full bg-accent/60 [animation-delay:120ms]" />
              <span className="h-2 w-0.5 animate-pulse rounded-full bg-accent/60 [animation-delay:240ms]" />
            </span>
            Listening
          </div>
        ) : null}
      </div>
    </Card>
  )
}
