import { Mic, Shield, Sparkles, UserRound, Video } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Select } from '../ui/Field'
import { cn } from '../../utils/cn'

export type SettingsSectionId = 'profile' | 'recording' | 'microphone' | 'ai' | 'account'

interface NavItem {
  id: SettingsSectionId
  label: string
  icon: LucideIcon
}

const ITEMS: NavItem[] = [
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'recording', label: 'Recording', icon: Video },
  { id: 'microphone', label: 'Microphone', icon: Mic },
  { id: 'ai', label: 'AI summarization', icon: Sparkles },
  { id: 'account', label: 'Account', icon: Shield },
]

interface SettingsNavProps {
  active: SettingsSectionId
  onChange: (id: SettingsSectionId) => void
}

export function SettingsNav({ active, onChange }: SettingsNavProps) {
  return (
    <nav className="min-w-0 lg:sticky lg:top-24">
      <div className="lg:hidden">
        <Select
          value={active}
          onChange={(event) => onChange(event.target.value as SettingsSectionId)}
          aria-label="Settings section"
        >
          {ITEMS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="hidden lg:block">
        <p className="eyebrow px-3 pb-3">Preferences</p>
        <div className="flex flex-col gap-1 rounded-card border border-line bg-surface p-1.5 shadow-card">
          {ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = item.id === active
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                aria-current={isActive ? 'true' : undefined}
                className={cn(
                  'group flex items-center gap-2.5 rounded-full border px-3 py-2.5 text-left text-[13px] font-medium transition-all duration-200',
                  isActive
                    ? 'border-line bg-paper-soft text-ink shadow-sm'
                    : 'border-transparent text-ink-muted hover:bg-paper-soft/70 hover:text-ink',
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    isActive ? 'text-accent' : 'text-ink-faint group-hover:text-ink-muted',
                  )}
                  strokeWidth={1.8}
                />
                <span className="flex-1">{item.label}</span>
                {isActive ? <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden /> : null}
              </button>
            )
          })}
        </div>
        <p className="mt-4 px-3 font-mono text-[9px] leading-4 uppercase tracking-[0.08em] text-ink-faint">
          Changes apply to this workspace
        </p>
      </div>
    </nav>
  )
}
