import { useEffect, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { SectionCard, SettingRow } from './Section'
import { Button } from '../ui/Button'
import { Label, Select, Switch } from '../ui/Field'
import { MICROPHONES } from '../../data/recording'
import { useToast } from '../../hooks/useToast'
import { cn } from '../../utils/cn'

export function MicrophonePreferences() {
  const { toast } = useToast()
  const [device, setDevice] = useState(MICROPHONES[0].id)
  const [volume, setVolume] = useState(72)
  const [muteOnJoin, setMuteOnJoin] = useState(true)
  const [autoAdjust, setAutoAdjust] = useState(true)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    if (!testing) return
    const timer = window.setTimeout(() => setTesting(false), 4000)
    return () => window.clearTimeout(timer)
  }, [testing])

  return (
    <SectionCard
      icon={Mic}
      title="Microphone preferences"
      description="Choose the input device and how Meetly captures your voice."
      footer={
        <>
          <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
            Last checked: input level looks healthy
          </span>
          <Button size="sm" onClick={() => toast('Microphone preferences saved.')}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="border-b border-line/70 px-5 py-5 sm:px-6">
        <Label htmlFor="mic-device" className="mb-1.5">
          Input device
        </Label>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            id="mic-device"
            value={device}
            onChange={(event) => setDevice(event.target.value)}
            wrapperClassName="min-w-[240px] flex-1"
          >
            {MICROPHONES.map((mic) => (
              <option key={mic.id} value={mic.id}>
                {mic.label} — {mic.detail}
              </option>
            ))}
          </Select>
          <Button
            variant={testing ? 'secondary' : 'subtle'}
            size="md"
            onClick={() => setTesting((prev) => !prev)}
          >
            {testing ? (
              <>
                <Square className="h-3 w-3" />
                Stop test
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                Test microphone
              </>
            )}
          </Button>
        </div>

        <div className="mt-3 flex h-10 items-end gap-[3px] rounded-xl border border-line bg-paper-soft/70 px-3 py-2">
          {Array.from({ length: 42 }).map((_, index) => (
            <span
              key={index}
              className={cn(
                'w-full rounded-full transition-all duration-150',
                testing ? 'animate-pulse bg-accent/70' : 'bg-line-strong',
              )}
              style={{
                height: testing
                  ? `${30 + ((index * 37) % 60)}%`
                  : `${12 + ((index * 13) % 22)}%`,
                animationDelay: `${index * 40}ms`,
              }}
            />
          ))}
        </div>
        <p className="mt-2 text-[11px] text-ink-faint">
          {testing
            ? 'Listening… say a few words to check your level.'
            : 'Speak to see your input level. Aim for a consistent, mid-range signal.'}
        </p>
      </div>

      <SettingRow label="Input volume" description="Adjust the gain applied to your microphone.">
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
            aria-label="Input volume"
            className="h-1.5 w-[160px] cursor-pointer appearance-none rounded-full bg-line-strong accent-accent"
          />
          <span className="w-9 text-right font-mono text-[11px] text-ink-muted tabular">
            {volume}%
          </span>
        </div>
      </SettingRow>

      <SettingRow
        label="Mute when joining"
        description="Start every recording muted until you unmute."
      >
        <Switch checked={muteOnJoin} onChange={setMuteOnJoin} label="Mute when joining" />
      </SettingRow>

      <SettingRow
        label="Auto-adjust input level"
        description="Meetly balances your microphone gain during recording."
      >
        <Switch checked={autoAdjust} onChange={setAutoAdjust} label="Auto-adjust input level" />
      </SettingRow>
    </SectionCard>
  )
}
