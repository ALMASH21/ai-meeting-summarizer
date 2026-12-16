import { useMemo, useState } from 'react'
import { Copy, SearchX } from 'lucide-react'
import type { Meeting, TranscriptLine } from '../../types'
import { Card, CardHeader } from '../ui/Card'
import { Button } from '../ui/Button'
import { SearchInput } from '../ui/Field'
import { Avatar } from '../ui/Avatar'
import { EmptyState } from '../ui/EmptyState'
import { HighlightedText } from '../ui/HighlightedText'
import { copyText } from '../../utils/export'
import { useToast } from '../../hooks/useToast'
import { cn } from '../../utils/cn'
import { formatTimestamp } from '../../utils/format'

export function TranscriptSection({ meeting }: { meeting: Meeting }) {
  const [query, setQuery] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const { toast } = useToast()

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) return meeting.transcript
    return meeting.transcript.filter(
      (line) =>
        line.text.toLowerCase().includes(trimmed) || line.speaker.toLowerCase().includes(trimmed),
    )
  }, [meeting.transcript, query])

  const speakers = new Set(meeting.transcript.map((line) => line.speaker)).size

  const jumpTo = (line: TranscriptLine) => {
    setActiveId(line.id)
    const node = document.getElementById(`transcript-line-${line.id}`)
    node?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => setActiveId(null), 1800)
  }

  const copyTranscript = async () => {
    const text = meeting.transcript
      .map((line) => `[${formatTimestamp(line.timestamp)}] ${line.speaker}: ${line.text}`)
      .join('\n')
    const copied = await copyText(text)
    toast(
      copied ? 'Transcript copied to clipboard.' : 'Could not copy the transcript.',
      copied ? 'success' : 'error',
    )
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Full transcript"
        description={`${meeting.transcript.length} segments · ${speakers} speakers`}
        action={
          <Button variant="ghost" size="sm" onClick={copyTranscript}>
            <Copy className="h-3.5 w-3.5" />
            Copy
          </Button>
        }
      />

      <div className="border-b border-line/70 px-5 py-4 sm:px-6">
        <SearchInput value={query} onChange={setQuery} placeholder="Search this transcript" />
        <div className="mt-3 flex items-center gap-2.5">
          <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
            Jump to
          </span>
          <div className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {meeting.transcript.map((line) => (
              <button
                key={line.id}
                type="button"
                onClick={() => jumpTo(line)}
                className="shrink-0 rounded-full border border-line bg-paper-soft px-2 py-0.5 font-mono text-[9.5px] text-ink-muted transition-colors hover:border-accent/30 hover:bg-accent-wash hover:text-accent-deep"
              >
                {formatTimestamp(line.timestamp)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-h-[540px] space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
        {filtered.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No matches in this transcript"
            description={`Nothing matches “${query}”. Try a different name or phrase.`}
            className="py-8"
          />
        ) : (
          filtered.map((line) => (
            <div
              key={line.id}
              id={`transcript-line-${line.id}`}
              className={cn(
                '-mx-2 flex gap-3 rounded-xl px-2 py-2 transition-colors',
                activeId === line.id && 'bg-accent-wash',
              )}
            >
              <Avatar name={line.speaker} size="sm" className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-[12px] font-semibold text-ink">{line.speaker}</span>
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
      </div>
    </Card>
  )
}
