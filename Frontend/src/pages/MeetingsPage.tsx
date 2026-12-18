import { useEffect, useMemo, useState } from 'react'
import { AudioLines, Mic } from 'lucide-react'
import type { Meeting } from '../types'
import { Card } from '../components/ui/Card'
import { LinkButton, Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/layout/PageHeader'
import { MeetingsToolbar } from '../components/meetings/MeetingsToolbar'
import type { DateFilter, DurationFilter, SortOrder } from '../components/meetings/MeetingsToolbar'
import { MeetingsTable } from '../components/meetings/MeetingsTable'
import { Pagination } from '../components/meetings/Pagination'
import { useMeetings } from '../hooks/useMeetings'
import { useToast } from '../hooks/useToast'
import { formatDate } from '../utils/format'

const PAGE_SIZE = 6

export function MeetingsPage() {
  const { meetings, deleteMeeting, loading } = useMeetings()
  const { toast } = useToast()

  const [query, setQuery] = useState('')
  const [dateFilter, setDateFilter] = useState<DateFilter>('all')
  const [durationFilter, setDurationFilter] = useState<DurationFilter>('all')
  const [sort, setSort] = useState<SortOrder>('newest')
  const [page, setPage] = useState(1)
  const [deleteTarget, setDeleteTarget] = useState<Meeting | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setPage(1)
  }, [query, dateFilter, durationFilter, sort])

  const filtered = useMemo(() => {
    const now = Date.now()
    const needle = query.trim().toLowerCase()

    const list = meetings.filter((meeting) => {
      if (needle) {
        const haystack = [
          meeting.title,
          meeting.summary,
          ...meeting.participants.map((person) => person.name),
          ...meeting.keyPoints,
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(needle)) return false
      }

      if (dateFilter !== 'all') {
        const days = Number(dateFilter)
        if (now - new Date(meeting.date).getTime() > days * 24 * 60 * 60 * 1000) return false
      }

      if (durationFilter === 'short' && meeting.duration >= 1800) return false
      if (durationFilter === 'medium' && (meeting.duration < 1800 || meeting.duration > 3600)) {
        return false
      }
      if (durationFilter === 'long' && meeting.duration <= 3600) return false

      return true
    })

    return list.sort((a, b) => {
      const diff = new Date(a.date).getTime() - new Date(b.date).getTime()
      return sort === 'newest' ? -diff : diff
    })
  }, [meetings, query, dateFilter, durationFilter, sort])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const isFiltered = query !== '' || dateFilter !== 'all' || durationFilter !== 'all'

  const resetFilters = () => {
    setQuery('')
    setDateFilter('all')
    setDurationFilter('all')
    setSort('newest')
  }

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    const ok = await deleteMeeting(deleteTarget.id)
    setDeleting(false)
    if (!ok) return
    toast(`“${deleteTarget.title}” was deleted.`)
    setDeleteTarget(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace library"
        title="Meetings"
        description="Search, review, and revisit every recorded conversation. Each entry holds its summary, transcript, and follow-ups."
        actions={
          <LinkButton to="/record">
            <Mic className="h-4 w-4" />
            New meeting
          </LinkButton>
        }
      />

      <Card className="overflow-hidden">
        <MeetingsToolbar
          query={query}
          onQueryChange={setQuery}
          dateFilter={dateFilter}
          onDateFilterChange={setDateFilter}
          durationFilter={durationFilter}
          onDurationFilterChange={setDurationFilter}
          sort={sort}
          onSortChange={setSort}
          onReset={resetFilters}
          isFiltered={isFiltered}
        />

        <MeetingsTable
          meetings={pageItems}
          loading={loading}
          onDelete={setDeleteTarget}
          onClearFilters={resetFilters}
        />

        {!loading && filtered.length > 0 ? (
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filtered.length}
            onChange={setPage}
          />
        ) : null}
      </Card>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null)
        }}
        title="Delete this meeting?"
        description="The recording, transcript, summary, and action items will be permanently removed."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete meeting'}
            </Button>
          </>
        }
      >
        {deleteTarget ? (
          <div className="flex items-start gap-3 rounded-2xl border border-line bg-paper-soft px-4 py-3.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink-muted">
              <AudioLines className="h-4 w-4" strokeWidth={1.7} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-ink">{deleteTarget.title}</p>
              <p className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-faint">
                {formatDate(deleteTarget.date)} · {deleteTarget.participants.length} participants
              </p>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
