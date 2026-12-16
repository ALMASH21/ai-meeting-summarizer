import { RotateCcw, SlidersHorizontal } from 'lucide-react'
import { Button } from '../ui/Button'
import { SearchInput, Select } from '../ui/Field'

export type DateFilter = 'all' | '7' | '30' | '90'
export type DurationFilter = 'all' | 'short' | 'medium' | 'long'
export type SortOrder = 'newest' | 'oldest'

interface MeetingsToolbarProps {
  query: string
  onQueryChange: (value: string) => void
  dateFilter: DateFilter
  onDateFilterChange: (value: DateFilter) => void
  durationFilter: DurationFilter
  onDurationFilterChange: (value: DurationFilter) => void
  sort: SortOrder
  onSortChange: (value: SortOrder) => void
  onReset: () => void
  isFiltered: boolean
}

export function MeetingsToolbar({
  query,
  onQueryChange,
  dateFilter,
  onDateFilterChange,
  durationFilter,
  onDurationFilterChange,
  sort,
  onSortChange,
  onReset,
  isFiltered,
}: MeetingsToolbarProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-line/70 px-5 py-4 lg:flex-row lg:items-center lg:justify-between sm:px-6">
      <SearchInput
        value={query}
        onChange={onQueryChange}
        placeholder="Search meetings, people, or topics"
        className="w-full lg:max-w-sm"
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-0.5 hidden items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint xl:inline-flex">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filter
        </span>
        <Select
          value={dateFilter}
          onChange={(event) => onDateFilterChange(event.target.value as DateFilter)}
          aria-label="Filter by date"
          wrapperClassName="w-[142px]"
        >
          <option value="all">Any date</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </Select>

        <Select
          value={durationFilter}
          onChange={(event) => onDurationFilterChange(event.target.value as DurationFilter)}
          aria-label="Filter by duration"
          wrapperClassName="w-[150px]"
        >
          <option value="all">Any duration</option>
          <option value="short">Under 30 min</option>
          <option value="medium">30–60 min</option>
          <option value="long">Over 60 min</option>
        </Select>

        <Select
          value={sort}
          onChange={(event) => onSortChange(event.target.value as SortOrder)}
          aria-label="Sort meetings"
          wrapperClassName="w-[138px]"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </Select>

        {isFiltered ? (
          <Button variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        ) : null}
      </div>
    </div>
  )
}
