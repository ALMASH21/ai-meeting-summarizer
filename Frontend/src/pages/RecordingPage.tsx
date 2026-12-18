import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Info, Mic, Pause, Play, ShieldCheck, Square, Waves } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import type { RecordingState } from '../types'
import { Card } from '../components/ui/Card'
import { Button, LinkButton } from '../components/ui/Button'
import { Label, Select } from '../components/ui/Field'
import { AvatarStack } from '../components/ui/Avatar'
import { Waveform } from '../components/recording/Waveform'
import { TranscriptPanel } from '../components/recording/TranscriptPanel'
import { ProcessingScreen } from '../components/recording/ProcessingScreen'
import { useRecordingSimulation } from '../hooks/useRecordingSimulation'
import { useMeetings } from '../hooks/useMeetings'
import { useToast } from '../hooks/useToast'
import { MICROPHONES, PROCESSING_STEPS, RECORDING_PARTICIPANTS } from '../data/recording'
import { buildMeetingFromRecording } from '../utils/newMeeting'
import { formatTimer } from '../utils/format'
import { cn } from '../utils/cn'

const STATUS_COPY: Record<RecordingState, { label: string; pill: string; dot: string }> = {
  idle: {
    label: 'Ready to record',
    pill: 'border-line bg-paper-soft text-ink-muted',
    dot: 'bg-ink-faint',
  },
  recording: {
    label: 'Recording',
    pill: 'border-danger/20 bg-danger-soft text-danger',
    dot: 'bg-danger animate-pulse',
  },
  paused: {
    label: 'Paused',
    pill: 'border-warning/20 bg-warning-soft text-warning',
    dot: 'bg-warning',
  },
  processing: {
    label: 'Processing',
    pill: 'border-accent/20 bg-accent-wash text-accent-deep',
    dot: 'bg-accent animate-pulse',
  },
}

export function RecordingPage() {
  const navigate = useNavigate()
  const { addMeeting } = useMeetings()
  const { toast } = useToast()

  const [title, setTitle] = useState('Weekly product sync')
  const [microphone, setMicrophone] = useState(MICROPHONES[0].id)
  const createdRef = useRef(false)

  const { state, elapsed, lines, stepIndex, start, pause, resume, stop, reset } =
    useRecordingSimulation()

  useEffect(() => {
    if (state !== 'processing' || stepIndex < PROCESSING_STEPS.length || createdRef.current) {
      return
    }
    createdRef.current = true
    let cancelled = false
    const meeting = buildMeetingFromRecording({
      title: title.trim() || 'Untitled meeting',
      duration: Math.max(elapsed, 1),
      lines,
    })

    const save = async () => {
      const saved = await addMeeting(meeting)
      if (cancelled) return
      if (!saved) {
        // The provider already surfaced the API error; hand the recorder back to the user.
        createdRef.current = false
        reset()
        return
      }
      toast('Meeting processed — your summary is ready.')
      navigate(`/meetings/${saved.id}`)
    }
    void save()

    return () => {
      cancelled = true
    }
  }, [state, stepIndex, title, elapsed, lines, addMeeting, toast, navigate, reset])

  if (state === 'processing') {
    return (
      <ProcessingScreen
        title={title.trim() || 'Untitled meeting'}
        duration={Math.max(elapsed, 1)}
        stepIndex={stepIndex}
      />
    )
  }

  const status = STATUS_COPY[state]
  const isIdle = state === 'idle'
  const isRecording = state === 'recording'
  const isPaused = state === 'paused'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to dashboard
        </Link>
        <span className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
          <ShieldCheck className="h-3.5 w-3.5" />
          Encrypted in transit · deleted after processing
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="min-w-0 space-y-4 lg:col-span-3">
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-line/70 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <div className="min-w-0 flex-1">
                <Label htmlFor="meeting-title" className="mb-1.5">
                  Meeting title
                </Label>
                <input
                  id="meeting-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={80}
                  disabled={!isIdle}
                  placeholder="Untitled meeting"
                  className="display w-full rounded-xl border border-transparent bg-transparent px-0 py-0.5 text-[28px] leading-tight text-ink outline-none transition-colors placeholder:text-ink-faint hover:border-line hover:bg-paper-soft/60 hover:px-2 focus:border-accent/40 focus:bg-paper-soft/60 focus:px-2 focus:ring-4 focus:ring-accent/10 disabled:hover:border-transparent disabled:hover:px-0 sm:text-[32px]"
                />
              </div>
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] sm:self-auto',
                  status.pill,
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', status.dot)} />
                {status.label}
              </span>
            </div>

            <div className="px-5 pt-6 sm:px-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <AvatarStack names={RECORDING_PARTICIPANTS} max={4} size="sm" />
                  <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                      In this room
                    </p>
                    <p className="text-[11.5px] text-ink-muted">
                      {RECORDING_PARTICIPANTS.length} participants connected
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper-soft px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted">
                  <Waves className="h-3 w-3 text-accent" />
                  Noise suppression on
                </span>
              </div>

              <div className="mt-7 flex flex-col items-center">
                <p className="font-mono text-[52px] font-medium leading-none tracking-[-0.03em] text-ink tabular sm:text-[64px]">
                  {formatTimer(elapsed)}
                </p>
                <p className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
                  {isIdle
                    ? 'Ready when you are'
                    : isPaused
                      ? 'Recording paused'
                      : 'Recording in progress'}
                </p>
                <div className="mt-6 w-full rounded-2xl border border-line bg-paper-soft/70">
                  <Waveform state={state} />
                </div>
              </div>
            </div>

            <div className="mt-7 grid gap-4 border-t border-line/70 px-5 py-5 sm:grid-cols-[1fr_auto] sm:items-end sm:px-7">
              <div>
                <Label htmlFor="microphone" hint={isIdle ? undefined : 'Locked while recording'}>
                  Microphone
                </Label>
                <Select
                  id="microphone"
                  value={microphone}
                  onChange={(event) => setMicrophone(event.target.value)}
                  disabled={!isIdle}
                  className="mt-1.5"
                >
                  {MICROPHONES.map((mic) => (
                    <option key={mic.id} value={mic.id}>
                      {mic.label} — {mic.detail}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {isIdle ? (
                  <Button size="lg" onClick={start} className="w-full sm:w-auto">
                    <Mic className="h-4 w-4" />
                    Start recording
                  </Button>
                ) : null}

                {isRecording ? (
                  <Button variant="secondary" size="lg" onClick={pause}>
                    <Pause className="h-4 w-4" />
                    Pause
                  </Button>
                ) : null}

                {isPaused ? (
                  <Button size="lg" onClick={resume}>
                    <Play className="h-4 w-4" />
                    Resume
                  </Button>
                ) : null}

                {isRecording || isPaused ? (
                  <Button variant="danger" size="lg" onClick={stop}>
                    <Square className="h-3.5 w-3.5" />
                    Stop &amp; summarize
                  </Button>
                ) : null}
              </div>
            </div>
          </Card>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                icon: Waves,
                title: 'Noise suppression',
                text: 'Background noise is filtered automatically.',
              },
              {
                icon: Info,
                title: 'Speaker labels',
                text: 'Participants are identified in the transcript.',
              },
              {
                icon: ShieldCheck,
                title: 'Private by default',
                text: 'Only your workspace can open this meeting.',
              },
            ].map(({ icon: Icon, title: tipTitle, text }) => (
              <div
                key={tipTitle}
                className="rounded-card border border-line bg-surface/70 px-4 py-4 shadow-card"
              >
                <div className="flex items-center gap-2 text-[12px] font-medium text-ink">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-paper-soft text-ink-muted">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  {tipTitle}
                </div>
                <p className="mt-2 text-[11px] leading-4 text-ink-muted">{text}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-dashed border-line-strong bg-surface/50 px-4 py-3">
            <p className="text-[11px] leading-4 text-ink-muted">
              Demo mode: audio capture, transcription, and the initial summary are simulated in the
              browser. Finished meetings, notes, and action items save to your Meetly account.
            </p>
            <LinkButton to="/meetings" variant="ghost" size="sm">
              Meeting history
            </LinkButton>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-2">
          <TranscriptPanel lines={lines} state={state} />
        </div>
      </div>
    </div>
  )
}
