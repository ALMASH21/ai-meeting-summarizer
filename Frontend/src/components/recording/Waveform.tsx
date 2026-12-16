import { useEffect, useState } from 'react'
import type { RecordingState } from '../../types'
import { cn } from '../../utils/cn'

const BAR_COUNT = 72

function envelope(index: number): number {
  return Math.sin((index / (BAR_COUNT - 1)) * Math.PI) * 0.75 + 0.25
}

function idleHeights(): number[] {
  return Array.from({ length: BAR_COUNT }, (_, index) =>
    Math.round((6 + (index % 4) * 1.5) * envelope(index)) + 4,
  )
}

export function Waveform({ state }: { state: RecordingState }) {
  const [heights, setHeights] = useState<number[]>(idleHeights)

  useEffect(() => {
    if (state !== 'recording') return
    const interval = window.setInterval(() => {
      setHeights(
        Array.from({ length: BAR_COUNT }, (_, index) =>
          Math.max(4, Math.round((10 + Math.random() * 54) * envelope(index))),
        ),
      )
    }, 140)
    return () => window.clearInterval(interval)
  }, [state])

  useEffect(() => {
    if (state === 'idle') setHeights(idleHeights())
  }, [state])

  return (
    <div
      className="flex h-28 w-full items-center justify-center gap-[3px] px-4"
      role="img"
      aria-label={state === 'recording' ? 'Live audio waveform' : 'Audio waveform'}
    >
      {heights.map((height, index) => (
        <span
          key={index}
          className={cn(
            'w-[3px] rounded-full transition-all duration-150 ease-out',
            state === 'recording'
              ? 'bg-accent'
              : state === 'paused'
                ? 'bg-warning/70'
                : 'bg-line-strong',
          )}
          style={{ height: `${height}px` }}
        />
      ))}
    </div>
  )
}
