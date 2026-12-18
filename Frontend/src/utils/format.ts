const DAY = 24 * 60 * 60 * 1000

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY)
}

export function isoDaysFromNow(days: number, hour = 10, minute = 0): string {
  const date = addDays(new Date(), days)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

export function formatDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 min'
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.round((totalSeconds % 3600) / 60)
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h`
  if (minutes === 0) return 'Under a minute'
  return `${minutes} min`
}

export function formatTimer(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (value: number) => value.toString().padStart(2, '0')
  return hours > 0
    ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`
}

export function formatTimestamp(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = Math.floor(totalSeconds % 60)
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
}

function parseIso(iso: string): Date | null {
  if (!iso) return null
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(
  iso: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' },
): string {
  const date = parseIso(iso)
  if (!date) return '—'
  return date.toLocaleDateString('en-US', options)
}

export function formatTime(iso: string): string {
  const date = parseIso(iso)
  if (!date) return '—'
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} · ${formatTime(iso)}`
}

export function relativeDay(iso: string): string {
  const target = parseIso(iso)
  if (!target) return '—'
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate())
  const diffDays = Math.round((startOfToday.getTime() - startOfTarget.getTime()) / DAY)

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays > 1 && diffDays < 7) return `${diffDays} days ago`
  if (diffDays === -1) return 'Tomorrow'
  if (diffDays < -1 && diffDays > -7) return `In ${Math.abs(diffDays)} days`
  return formatDate(iso)
}

export function dueLabel(iso: string, completed = false): string {
  const due = parseIso(iso)
  if (!due) return 'No due date'
  if (completed) return formatDate(iso, { month: 'short', day: 'numeric' })
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfDue = new Date(due.getFullYear(), due.getMonth(), due.getDate())
  const diffDays = Math.round((startOfDue.getTime() - startOfToday.getTime()) / DAY)

  if (diffDays < 0) {
    return diffDays === -1 ? 'Overdue by 1 day' : `Overdue by ${Math.abs(diffDays)} days`
  }
  if (diffDays === 0) return 'Due today'
  if (diffDays === 1) return 'Due tomorrow'
  if (diffDays < 7) return `Due in ${diffDays} days`
  return `Due ${formatDate(iso, { month: 'short', day: 'numeric' })}`
}

export function isOverdue(iso: string, completed: boolean): boolean {
  if (completed) return false
  const due = parseIso(iso)
  if (!due) return false
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfDue = new Date(due.getFullYear(), due.getMonth(), due.getDate())
  return startOfDue.getTime() < startOfToday.getTime()
}

export function initials(name: string): string {
  return name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

const AVATAR_PALETTE = [
  'bg-[#E9DCC9] text-[#6B4A2A]',
  'bg-[#DCE7DE] text-[#3F5C46]',
  'bg-[#F1D9CD] text-[#7A3A22]',
  'bg-[#E4E0EC] text-[#514766]',
  'bg-[#DDE6EC] text-[#3E5766]',
  'bg-[#EFE4C9] text-[#6C5726]',
  'bg-[#E6D8D6] text-[#674440]',
  'bg-[#DCE8E4] text-[#3D5C53]',
]

export function avatarColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 9973
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length]
}

export function greeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text
  return `${text.slice(0, length).trimEnd()}…`
}
