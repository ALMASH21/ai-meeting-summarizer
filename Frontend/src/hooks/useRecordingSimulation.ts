import { useCallback, useEffect, useRef, useState } from 'react'
import type { RecordingState, TranscriptLine } from '../types'
import { LIVE_TRANSCRIPT, PROCESSING_STEPS } from '../data/recording'

interface RecordingSimulation {
  state: RecordingState
  elapsed: number
  lines: TranscriptLine[]
  stepIndex: number
  start: () => void
  pause: () => void
  resume: () => void
  stop: () => void
  reset: () => void
}

export function useRecordingSimulation(): RecordingSimulation {
  const [state, setState] = useState<RecordingState>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [lines, setLines] = useState<TranscriptLine[]>([])
  const [stepIndex, setStepIndex] = useState(0)
  const lineIndex = useRef(0)

  useEffect(() => {
    if (state !== 'recording') return
    const interval = window.setInterval(() => {
      setElapsed((prev) => prev + 1)
    }, 1000)
    return () => window.clearInterval(interval)
  }, [state])

  const appendLine = useCallback((timestamp: number) => {
    const source = LIVE_TRANSCRIPT[lineIndex.current % LIVE_TRANSCRIPT.length]
    lineIndex.current += 1
    setLines((prev) => [
      ...prev,
      {
        id: `live_${lineIndex.current}`,
        speaker: source.speaker,
        timestamp,
        text: source.text,
      },
    ])
  }, [])

  useEffect(() => {
    if (state !== 'recording' || elapsed === 0) return
    if (elapsed % 5 !== 0) return
    appendLine(elapsed)
  }, [elapsed, state, appendLine])

  useEffect(() => {
    if (state !== 'processing') return
    setStepIndex(0)
    const timers = PROCESSING_STEPS.map((_, index) =>
      window.setTimeout(() => setStepIndex(index + 1), (index + 1) * 1150),
    )
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [state])

  const start = useCallback(() => {
    setElapsed(0)
    setLines([])
    setStepIndex(0)
    lineIndex.current = 0
    setState('recording')
    appendLine(0)
  }, [appendLine])

  const pause = useCallback(() => {
    setState((prev) => (prev === 'recording' ? 'paused' : prev))
  }, [])

  const resume = useCallback(() => {
    setState((prev) => (prev === 'paused' ? 'recording' : prev))
  }, [])

  const stop = useCallback(() => {
    setState((prev) => (prev === 'idle' || prev === 'processing' ? prev : 'processing'))
  }, [])

  const reset = useCallback(() => {
    setState('idle')
    setElapsed(0)
    setLines([])
    setStepIndex(0)
    lineIndex.current = 0
  }, [])

  return { state, elapsed, lines, stepIndex, start, pause, resume, stop, reset }
}
