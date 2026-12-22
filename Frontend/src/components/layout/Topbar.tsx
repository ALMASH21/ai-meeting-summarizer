import { Bell, ChevronRight, Menu, Mic, Search } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Avatar } from '../ui/Avatar'
import { buttonStyles } from '../ui/Button'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'

function pageTitle(pathname: string): string {
  if (pathname === '/') return 'Dashboard'
  if (pathname.startsWith('/record')) return 'New recording'
  if (pathname.startsWith('/meetings/')) return 'Meeting summary'
  if (pathname.startsWith('/meetings')) return 'Meetings'
  if (pathname.startsWith('/notes')) return 'AI Notes'
  if (pathname.startsWith('/action-items')) return 'Action items'
  if (pathname.startsWith('/settings')) return 'Settings'
  return 'Meetly AI'
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { user } = useAuth()

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/80 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-10">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Open navigation"
          className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="hidden font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint sm:inline">
            Workspace
          </span>
          <ChevronRight className="hidden h-3 w-3 text-ink-faint/60 sm:inline" />
          <span className="truncate text-[12px] font-medium text-ink-soft">{pageTitle(pathname)}</span>
        </div>

        <Link
          to="/meetings"
          className="hidden h-9 w-56 items-center gap-2 rounded-full border border-line bg-surface/70 px-3.5 text-[12px] text-ink-faint transition-colors hover:border-line-strong hover:text-ink-muted md:flex"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="flex-1 text-left">Search meetings</span>
          <kbd className="rounded-full border border-line bg-paper px-1.5 font-mono text-[9px] text-ink-faint">
            /
          </kbd>
        </Link>

        <button
          type="button"
          onClick={() => toast('You’re all caught up. No new notifications.', 'info')}
          aria-label="Notifications"
          className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink focus-ring"
        >
          <Bell className="h-4 w-4" strokeWidth={1.8} />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent ring-2 ring-paper" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/record')}
          className={buttonStyles('primary', 'sm', 'hidden sm:inline-flex')}
        >
          <Mic className="h-3.5 w-3.5" />
          Record
        </button>

        <Link to="/settings" aria-label="Open profile settings" className="rounded-full focus-ring">
          <Avatar name={user?.name ?? 'You'} imageUrl={user?.avatar} size="md" />
        </Link>
      </div>
    </header>
  )
}
