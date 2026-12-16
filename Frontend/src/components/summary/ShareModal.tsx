import { useState } from 'react'
import { Check, Copy, Link2 } from 'lucide-react'
import type { Meeting } from '../../types'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Input, Label, Switch } from '../ui/Field'
import { copyText, meetingShareLink } from '../../utils/export'
import { useToast } from '../../hooks/useToast'

interface ShareModalProps {
  open: boolean
  onClose: () => void
  meeting: Meeting
}

export function ShareModal({ open, onClose, meeting }: ShareModalProps) {
  const [includeTranscript, setIncludeTranscript] = useState(true)
  const [copied, setCopied] = useState(false)
  const { toast } = useToast()
  const link = meetingShareLink(meeting.id)

  const handleCopy = async () => {
    const copiedOk = await copyText(link)
    if (copiedOk) {
      setCopied(true)
      toast('Share link copied to clipboard.')
      window.setTimeout(() => setCopied(false), 2000)
    } else {
      toast('Could not copy the link. Select it manually instead.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share meeting"
      description="Anyone with the link can open this summary in your workspace."
      footer={
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="share-link" className="mb-1.5">
            Share link
          </Label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
              <Input id="share-link" readOnly value={link} className="pl-9 text-[12px]" />
            </div>
            <Button onClick={handleCopy} className="w-[92px]" aria-label="Copy share link">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-paper-soft/60 px-4 py-3.5">
          <div>
            <p className="text-[13px] font-medium text-ink">Include transcript</p>
            <p className="mt-0.5 text-[11px] leading-4 text-ink-muted">
              Recipients can read the full conversation and timestamps.
            </p>
          </div>
          <Switch
            checked={includeTranscript}
            onChange={setIncludeTranscript}
            label="Include transcript in share"
          />
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-accent/20 bg-accent-wash px-4 py-3 text-[11px] leading-5 text-accent-deep">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
          Sharing is limited to people in your Meetly workspace. External access can be enabled by
          an admin.
        </div>
      </div>
    </Modal>
  )
}
