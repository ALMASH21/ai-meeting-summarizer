import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  CircleDashed,
  Layers,
  ListFilter,
  Mic,
  SearchX,
} from 'lucide-react'
import type { ActionItemWithMeeting } from '../types'
import { Card } from '../components/ui/Card'
import { LinkButton, Button } from '../components/ui/Button'
import { SearchInput, Select } from '../components/ui/Field'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/layout/PageHeader'
import { ActionItemRow } from '../components/actions/ActionItemRow'
import { EditActionItemModal } from '../components/actions/EditActionItemModal'
import { useMeetings } from '../hooks/useMeetings'
import { isOverdue } from '../utils/format'

type Tab = 'all' | 'pending' | 'completed' | 'overdue'
type Sort = 'asc' | 'desc'

export function ActionItemsPage() {
  const { actionItems, meetings, toggleActionItem } = useMeetings()

  const [tab, setTab] = useState<Tab>('all')
  const [meetingFilter, setMeetingFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [sort, setSort] = useState<Sort>('asc')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<ActionItemWithMeeting | null>(null)

  const counts = useMemo(
    () => ({
      all: actionItems.length,
      pending: actionItems.filter((item) => !item.completed).length,
      completed: actionItems.filter((item) => item.completed).length,
      overdue: actionItems.filter((item) => isOverdue(item.dueDate, item.completed)).length,
    }),
    [actionItems],
  )

  const meetingsWithItems = useMemo(
    () => meetings.filter((meeting) => meeting.actionItems.length > 0),
    [meetings],
  )

  const assignees = useMemo(
    () => Array.from(new Set(actionItems.map((item) => item.assignee))).sort(),
    [actionItems],
  )

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = actionItems.filter((item) => {
      if (tab === 'pending' && item.completed) return false
      if (tab === 'completed' && !item.completed) return false
      if (tab === 'overdue' && !isOverdue(item.dueDate, item.completed)) return false
      if (meetingFilter !== 'all' && item.meetingId !== meetingFilter) return false
      if (assigneeFilter !== 'all' && item.assignee !== assigneeFilter) return false
      if (needle && !`${item.task} ${item.meetingTitle}`.toLowerCase().includes(needle)) {
        return false
      }
      return true
    })

    return list.sort((a, b) => {
      const diff = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      return sort === 'asc' ? diff : -diff
    })
  }, [actionItems, tab, meetingFilter, assigneeFilter, query, sort])

  const isFiltered = query !== '' || meetingFilter !== 'all' || assigneeFilter !== 'all'

  const resetFilters = () => {
    setQuery('')
    setMeetingFilter('all')
    setAssigneeFilter('all')
    setSort('asc')
    setTab('all')
  }

  const emptyCopy: Record<Tab, { title: string; description: string }> = {
    all: {
      title: 'No action items yet',
      description: 'Record a meeting and Meetly will pull out the follow-ups automatically.',
    },
    pending: {
      title: 'Nothing pending',
      description: 'Every open follow-up is complete. Nice work.',
    },
    completed: {
      title: 'No completed items yet',
      description: 'Completed action items will appear here for reference.',
    },
    overdue: {
      title: 'No overdue items',
      description: 'Every open follow-up is still on schedule.',
    },
  }

  const stats = [
    { label: 'Total', value: counts.all, icon: Layers },
    { label: 'Pending', value: counts.pending, icon: CircleDashed },
    { label: 'Completed', value: counts.completed, icon: CheckCircle2 },
    { label: 'Overdue', value: counts.overdue, icon: AlertTriangle },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Commitments"
        title="Action items"
        description="Track every commitment made across your meetings, with clear owners and due dates."
        actions={
          <LinkButton to="/record">
            <Mic className="h-4 w-4" />
            New meeting
          </LinkButton>
        }
      />

      <Card className="grid grid-cols-2 divide-x divide-y divide-line overflow-hidden lg:grid-cols-4 lg:divide-y-0">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex items-center justify-between gap-3 p-4 sm:p-5">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                {label}
              </p>
              <p className="mt-2 font-serif text-[34px] leading-none tracking-[-0.02em] text-ink tabular">
                {value}
              </p>
            </div>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-paper-soft text-ink-faint">
              <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
          </div>
        ))}
      </Card>

      <Card className="p-3 sm:p-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search action items"
            className="flex-1"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={meetingFilter}
              onChange={(event) => setMeetingFilter(event.target.value)}
              aria-label="Filter by meeting"
              wrapperClassName="min-w-[190px] flex-1 lg:flex-none"
            >
              <option value="all">All meetings</option>
              {meetingsWithItems.map((meeting) => (
                <option key={meeting.id} value={meeting.id}>
                  {meeting.title}
                </option>
              ))}
            </Select>

            <Select
              value={assigneeFilter}
              onChange={(event) => setAssigneeFilter(event.target.value)}
              aria-label="Filter by assignee"
              wrapperClassName="min-w-[160px] flex-1 lg:flex-none"
            >
              <option value="all">All assignees</option>
              {assignees.map((assignee) => (
                <option key={assignee} value={assignee}>
                  {assignee}
                </option>
              ))}
            </Select>

            <Select
              value={sort}
              onChange={(event) => setSort(event.target.value as Sort)}
              aria-label="Sort by due date"
              wrapperClassName="w-[150px]"
            >
              <option value="asc">Due soonest</option>
              <option value="desc">Due latest</option>
            </Select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-5 py-4 sm:px-6">
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <SegmentedControl<Tab>
              value={tab}
              onChange={setTab}
              options={[
                { value: 'all', label: 'All', count: counts.all },
                { value: 'pending', label: 'Pending', count: counts.pending },
                { value: 'completed', label: 'Completed', count: counts.completed },
                { value: 'overdue', label: 'Overdue', count: counts.overdue },
              ]}
            />
          </div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
            <ListFilter className="h-3.5 w-3.5" />
            {visible.length} {visible.length === 1 ? 'item' : 'items'}
          </div>
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={isFiltered ? SearchX : CheckSquare}
            title={isFiltered ? 'No items match these filters' : emptyCopy[tab].title}
            description={
              isFiltered
                ? 'Try a different meeting, assignee, or search term.'
                : emptyCopy[tab].description
            }
            action={
              isFiltered ? (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : tab === 'all' ? (
                <LinkButton to="/record" size="sm">
                  Start recording
                </LinkButton>
              ) : undefined
            }
          />
        ) : (
          <div className="divide-y divide-line/70">
            {visible.map((item) => (
              <ActionItemRow
                key={item.id}
                item={item}
                onToggle={() => toggleActionItem(item.meetingId, item.id)}
                onEdit={() => setEditing(item)}
              />
            ))}
          </div>
        )}
      </Card>

      <EditActionItemModal item={editing} onClose={() => setEditing(null)} />
    </div>
  )
}
