import {
  CheckSquare,
  LayoutDashboard,
  LogOut,
  Mic,
  Settings,
  Sparkles,
  Video,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { Avatar } from '../ui/Avatar'
import { Logo } from './Logo'
import { cn } from '../../utils/cn'
import { useAuth } from '../../hooks/useAuth'
import { useMeetings } from '../../hooks/useMeetings'

interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  end?: boolean
}

const WORKSPACE_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
  { label: 'Meetings', to: '/meetings', icon: Video },
  { label: 'AI Notes', to: '/notes', icon: Sparkles },
  { label: 'Action Items', to: '/action-items', icon: CheckSquare },
]

const ACCOUNT_NAV: NavItem[] = [{ label: 'Settings', to: '/settings', icon: Settings }]

interface SidebarProps {
  open: boolean
  onClose: () => void
}

function NavSection({ label, items, onNavigate }: { label: string; items: NavItem[]; onNavigate: () => void }) {
  return (
    <div>
      <p className="px-3 pb-2 font-mono text-[9.5px] font-medium uppercase tracking-[0.18em] text-ink-faint">
        {label}
      </p>
      <nav className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-2.5 rounded-full px-3 py-2.5 text-[13px] font-medium transition-all duration-200',
                  isActive
                    ? 'border border-line bg-surface text-ink shadow-sm'
                    : 'border border-transparent text-ink-muted hover:bg-surface/70 hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'h-[17px] w-[17px] shrink-0 transition-colors',
                      isActive ? 'text-accent' : 'text-ink-faint group-hover:text-ink-muted',
                    )}
                    strokeWidth={1.8}
                  />
                  <span className="flex-1">{item.label}</span>
                  {isActive ? <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden /> : null}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { user, logout } = useAuth()
  const { meetings } = useMeetings()

  const displayName = user?.name ?? 'Your account'
  const displayEmail = user?.email ?? ''
  const roleLabel = user?.role === 'admin' ? 'Admin' : 'Member'
  const totalMinutes = Math.round(
    meetings.reduce((total, meeting) => total + meeting.duration, 0) / 60,
  )

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-ink/30 backdrop-blur-[2px] transition-opacity duration-200 lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col border-r border-line bg-paper transition-transform duration-300 ease-out lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-20 items-center justify-between px-5">
          <Link to="/" onClick={onClose} className="rounded-md focus-ring">
            <Logo />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-ink/5 hover:text-ink lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pb-5">
          <Link
            to="/record"
            onClick={onClose}
            className="group flex h-11 w-full items-center justify-between gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-paper-soft shadow-sm transition-all duration-200 hover:bg-ink-soft active:translate-y-px focus-ring"
          >
            <span className="flex items-center gap-2">
              <Mic className="h-4 w-4" strokeWidth={1.9} />
              Record a meeting
            </span>
            <span className="rounded-full border border-paper/20 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-paper/60">
              new
            </span>
          </Link>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-3 pb-5">
          <NavSection label="Workspace" items={WORKSPACE_NAV} onNavigate={onClose} />
          <div className="mx-3 h-px bg-line" />
          <NavSection label="Account" items={ACCOUNT_NAV} onNavigate={onClose} />

          <div className="mx-1 mt-6 rounded-card border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
                Library
              </p>
              <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-accent-deep">
                {roleLabel}
              </span>
            </div>
            <p className="mt-2 font-serif text-[19px] leading-tight tracking-[-0.015em] text-ink">
              {meetings.length} {meetings.length === 1 ? 'meeting' : 'meetings'}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {totalMinutes} min recorded in your workspace
            </p>
            <Link
              to="/settings"
              onClick={onClose}
              className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted transition-colors hover:text-accent"
            >
              Manage account
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>

        <div className="border-t border-line p-3">
          <div className="flex items-center gap-1.5">
            <Link
              to="/settings"
              onClick={onClose}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-transparent px-2 py-2 transition-colors hover:border-line hover:bg-surface/70"
            >
              <Avatar name={displayName} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-ink">{displayName}</p>
                <p className="truncate text-[11px] text-ink-muted">{displayEmail}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => {
                onClose()
                logout()
              }}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-ink/5 hover:text-ink focus-ring"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
