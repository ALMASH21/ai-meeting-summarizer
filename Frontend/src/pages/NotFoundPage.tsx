import { Compass } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { LinkButton } from '../components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center py-10 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">Error 404</p>
      <p className="mt-4 font-serif text-[96px] leading-none tracking-[-0.04em] text-ink sm:text-[120px]">
        404
      </p>
      <h1 className="mt-3 font-serif text-[30px] leading-tight tracking-[-0.02em] text-ink">
        This page has moved on.
      </h1>
      <p className="mt-2.5 max-w-sm text-[13px] leading-6 text-ink-muted">
        The page you’re looking for doesn’t exist or has moved. Let’s get you back to your meetings.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
        <LinkButton to="/" variant="secondary">
          Go to dashboard
        </LinkButton>
        <LinkButton to="/meetings">
          <Compass className="h-4 w-4" />
          Browse meetings
        </LinkButton>
      </div>

      <Card className="mt-10 w-full px-5 py-4 text-left">
        <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
          Popular destinations
        </p>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5">
          {[
            { label: 'Dashboard', to: '/' },
            { label: 'Record a meeting', to: '/record' },
            { label: 'AI notes', to: '/notes' },
            { label: 'Action items', to: '/action-items' },
            { label: 'Settings', to: '/settings' },
          ].map((link) => (
            <LinkButton key={link.to} to={link.to} variant="ghost" size="sm" className="px-0">
              {link.label}
            </LinkButton>
          ))}
        </div>
      </Card>
    </div>
  )
}
