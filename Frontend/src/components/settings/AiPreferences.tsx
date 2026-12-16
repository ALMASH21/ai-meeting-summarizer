import { useState } from 'react'
import { Check, Sparkles } from 'lucide-react'
import { SectionCard, SettingRow } from './Section'
import { Button } from '../ui/Button'
import { Label, Select, Switch, Textarea } from '../ui/Field'
import { useToast } from '../../hooks/useToast'
import { cn } from '../../utils/cn'

const LENGTHS = [
  { id: 'concise', label: 'Concise', description: 'Two or three sentences with the essentials.' },
  { id: 'balanced', label: 'Balanced', description: 'A short paragraph plus key points.' },
  { id: 'detailed', label: 'Detailed', description: 'Full context, decisions, and nuance.' },
] as const

type Length = (typeof LENGTHS)[number]['id']

export function AiPreferences() {
  const { toast } = useToast()
  const [length, setLength] = useState<Length>('balanced')
  const [tone, setTone] = useState('professional')
  const [actionItems, setActionItems] = useState(true)
  const [decisions, setDecisions] = useState(true)
  const [names, setNames] = useState(true)
  const [instructions, setInstructions] = useState('')

  return (
    <SectionCard
      icon={Sparkles}
      title="AI summarization"
      description="Tune how Meetly writes summaries and extracts follow-ups."
      footer={
        <>
          <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
            Applied to new summaries
          </span>
          <Button size="sm" onClick={() => toast('AI preferences saved.')}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="border-b border-line/70 px-5 py-5 sm:px-6">
        <Label className="mb-2">Summary length</Label>
        <div className="grid gap-2 sm:grid-cols-3">
          {LENGTHS.map((option) => {
            const active = option.id === length
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setLength(option.id)}
                aria-pressed={active}
                className={cn(
                  'rounded-xl border p-3.5 text-left transition-all duration-200 focus-ring',
                  active
                    ? 'border-accent/40 bg-accent-wash ring-1 ring-accent/20'
                    : 'border-line bg-surface hover:border-line-strong hover:bg-paper-soft/60',
                )}
              >
                <span className="flex items-center justify-between">
                  <span className="text-[13px] font-medium text-ink">{option.label}</span>
                  {active ? <Check className="h-3.5 w-3.5 text-accent" /> : null}
                </span>
                <span className="mt-1 block text-[11px] leading-4 text-ink-muted">
                  {option.description}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <SettingRow
        label="Summary tone"
        description="How direct or conversational the writing should feel."
        htmlFor="ai-tone"
      >
        <Select
          id="ai-tone"
          value={tone}
          onChange={(event) => setTone(event.target.value)}
          wrapperClassName="w-[170px]"
        >
          <option value="professional">Professional</option>
          <option value="friendly">Friendly</option>
          <option value="direct">Direct</option>
          <option value="executive">Executive</option>
        </Select>
      </SettingRow>

      <SettingRow
        label="Extract action items"
        description="Detect owners and due dates from the conversation."
      >
        <Switch checked={actionItems} onChange={setActionItems} label="Extract action items" />
      </SettingRow>

      <SettingRow
        label="Include decisions section"
        description="Add a dedicated list of decisions made in the meeting."
      >
        <Switch checked={decisions} onChange={setDecisions} label="Include decisions section" />
      </SettingRow>

      <SettingRow
        label="Use participant names"
        description="Refer to people by name instead of speaker labels."
      >
        <Switch checked={names} onChange={setNames} label="Use participant names" />
      </SettingRow>

      <div className="px-5 py-5 sm:px-6">
        <Label htmlFor="ai-instructions" className="mb-1.5" hint={`${instructions.length}/500`}>
          Custom instructions
        </Label>
        <Textarea
          id="ai-instructions"
          value={instructions}
          onChange={(event) => setInstructions(event.target.value.slice(0, 500))}
          placeholder="e.g. Always call out customer commitments and flag pricing discussions."
          className="min-h-[88px]"
        />
        <p className="mt-1.5 text-[11px] text-ink-faint">
          These instructions are added to every summary generated in this workspace.
        </p>
      </div>
    </SectionCard>
  )
}
