import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays, Clock3, Download, Share2, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Meeting } from '../../types'
import { Button } from '../ui/Button'
import { StatusBadge } from '../ui/Badge'
import { AvatarStack } from '../ui/Avatar'
import { ShareModal } from './ShareModal'
import { useMeetings } from '../../hooks/useMeetings'
import { useToast } from '../../hooks/useToast'
import { downloadFile, meetingToText } from '../../utils/export'
import { formatDate, formatDuration, formatTime } from '../../utils/format'

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function MeetingHeader({ meeting }: { meeting: Meeting }) {
  const { updateMeeting } = useMeetings()
  const { toast } = useToast()
  const [shareOpen, setShareOpen] = useState(false)
  const [titleDraft, setTitleDraft] = useState(meeting.title)

  useEffect(() => {
    setTitleDraft(meeting.title)
  }, [meeting.id, meeting.title])

  const commitTitle = async () => {
    const nextTitle = titleDraft.trim()
    if (!nextTitle) {
      setTitleDraft(meeting.title)
      return
    }
    if (nextTitle === meeting.title) {
      if (titleDraft !== meeting.title) setTitleDraft(meeting.title)
      return
    }
    const saved = await updateMeeting(meeting.id, { title: nextTitle })
    if (saved) {
      toast('Meeting title updated.')
    } else {
      setTitleDraft(meeting.title)
    }
  }

  const handleDownload = () => {
    downloadFile(`${slugify(meeting.title)}-summary.txt`, meetingToText(meeting))
    toast('Summary downloaded as a text file.')
  }

  const participantNames = meeting.participants.map((person) => person.name)
  const namesPreview =
    participantNames.length <= 2
      ? participantNames.join(', ')
      : `${participantNames.slice(0, 2).join(', ')} +${participantNames.length - 2} more`

  return (
    <div>
      <Link
        to="/meetings"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All meetings
      </Link>

      <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="group">
            <input
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              onBlur={() => void commitTitle()}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
                if (event.key === 'Escape') {
                  setTitleDraft(meeting.title)
                  event.currentTarget.blur()
                }
              }}
              aria-label="Meeting title"
              className="display w-full max-w-2xl rounded-xl border border-transparent bg-transparent px-0 py-0.5 text-[34px] leading-[1.05] text-ink outline-none transition-colors placeholder:text-ink-faint hover:border-line hover:bg-surface/50 hover:px-3 focus:border-accent/40 focus:bg-surface focus:px-3 focus:ring-4 focus:ring-accent/10 sm:text-[42px]"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-muted">
              <CalendarDays className="h-3.5 w-3.5 text-ink-faint" />
              {formatDate(meeting.date)} · {formatTime(meeting.date)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-muted">
              <Clock3 className="h-3.5 w-3.5 text-ink-faint" />
              {formatDuration(meeting.duration)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-muted">
              <Users className="h-3.5 w-3.5 text-ink-faint" />
              {meeting.participants.length} participants
            </span>
            <StatusBadge status={meeting.status} />
          </div>

          <div className="mt-4 flex items-center gap-2.5">
            <AvatarStack names={participantNames} size="sm" max={4} />
            <span className="text-[11.5px] text-ink-muted">{namesPreview}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={handleDownload} className="flex-1 sm:flex-none">
            <Download className="h-3.5 w-3.5" />
            Download
          </Button>
          <Button onClick={() => setShareOpen(true)} className="flex-1 sm:flex-none">
            <Share2 className="h-3.5 w-3.5" />
            Share
          </Button>
        </div>
      </div>

      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} meeting={meeting} />
    </div>
  )
}
