import { useEffect, useState } from 'react'
import { Check, Loader2, Save } from 'lucide-react'
import type { Meeting } from '../../types'
import { Card, CardHeader } from '../ui/Card'
import { Button } from '../ui/Button'
import { useMeetings } from '../../hooks/useMeetings'
import { useToast } from '../../hooks/useToast'
import { cn } from '../../utils/cn'

export function NotesEditor({ meeting }: { meeting: Meeting }) {
  const { updateMeeting } = useMeetings()
  const { toast } = useToast()
  const [draft, setDraft] = useState(meeting.notes)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setDraft(meeting.notes)
  }, [meeting.id, meeting.notes])

  const dirty = draft !== meeting.notes

  const save = async () => {
    if (saving || !dirty) return
    setSaving(true)
    const saved = await updateMeeting(meeting.id, { notes: draft })
    setSaving(false)
    if (saved) toast('Notes saved.')
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Your notes"
        description="Private to you. Added to the meeting record for future reference."
        action={
          <Button
            variant={dirty ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => void save()}
            disabled={!dirty || saving}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : dirty ? (
              <Save className="h-3.5 w-3.5" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            {saving ? 'Saving…' : dirty ? 'Save notes' : 'Saved'}
          </Button>
        }
      />
      <textarea
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Add context, follow-ups, or anything the summary missed…"
        className="min-h-[130px] w-full resize-y border-0 bg-transparent px-5 py-5 text-[13.5px] leading-7 text-ink-soft outline-none placeholder:text-ink-faint focus:ring-0 sm:px-6"
        aria-label="Meeting notes"
      />
      <div className="flex items-center justify-between border-t border-line/70 bg-paper-soft/60 px-5 py-2.5 sm:px-6">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
          {draft.trim().length} characters
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em]',
            dirty ? 'font-medium text-accent' : 'text-ink-faint',
          )}
        >
          {saving || dirty ? <span className="h-1.5 w-1.5 rounded-full bg-accent" /> : null}
          {saving ? 'Saving…' : dirty ? 'Unsaved changes' : 'All changes saved'}
        </span>
      </div>
    </Card>
  )
}
