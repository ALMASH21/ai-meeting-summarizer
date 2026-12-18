import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, CheckCircle2, Loader2, ShieldCheck, Sparkles } from 'lucide-react'
import { Logo } from '../components/layout/Logo'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input, Label } from '../components/ui/Field'
import { useAuth } from '../hooks/useAuth'

type Mode = 'login' | 'register'

const HIGHLIGHTS = [
  'Meeting summaries, key points, and decisions in one calm timeline.',
  'Every follow-up tracked with an owner, due date, and completion state.',
  'Notes stay attached to each meeting so context never gets lost.',
]

export function AuthPage() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const isRegister = mode === 'register'

  const switchMode = (next: Mode) => {
    if (next === mode || submitting) return
    setMode(next)
    setError(null)
    setPassword('')
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return

    const cleanName = name.trim()
    const cleanEmail = email.trim()
    if (isRegister && !cleanName) {
      setError('Enter your name.')
      return
    }
    if (!cleanEmail) {
      setError('Enter your email address.')
      return
    }
    if (!cleanEmail.includes('@')) {
      setError('Enter a valid email address.')
      return
    }
    if (!password) {
      setError('Enter your password.')
      return
    }
    if (isRegister && password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      if (isRegister) {
        await register(cleanName, cleanEmail, password)
      } else {
        await login(cleanEmail, password)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="flex items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Logo />
        <span className="hidden items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink-faint sm:inline-flex">
          <ShieldCheck className="h-3.5 w-3.5" />
          JWT secured API
        </span>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-10 sm:px-6">
        <div className="grid w-full max-w-5xl items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          <section className="hidden lg:block">
            <p className="eyebrow flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5" />
              Meetly AI
            </p>
            <h1 className="mt-5 max-w-[13ch] font-serif text-[52px] leading-[0.97] tracking-[-0.03em] text-ink">
              Every meeting, <em className="italic text-accent">remembered.</em>
            </h1>
            <p className="mt-5 max-w-[46ch] text-[13.5px] leading-6 text-ink-muted">
              Meetly turns your conversations into searchable summaries, clear decisions, and
              follow-ups that actually get done.
            </p>
            <ul className="mt-8 space-y-3.5">
              {HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[13px] leading-6 text-ink-soft">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-success" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-10 max-w-[44ch] rounded-2xl border border-dashed border-line-strong bg-surface/60 px-4 py-3 text-[11.5px] leading-5 text-ink-muted">
              Demo note: audio capture, transcription, and the initial summary are simulated in the
              browser. Accounts, meetings, notes, action items, and summary regeneration are saved to
              the real Meetly backend.
            </p>
          </section>

          <Card className="mx-auto w-full max-w-md p-6 shadow-card sm:p-8">
            <div className="lg:hidden">
              <p className="eyebrow">Meetly AI</p>
              <h1 className="mt-2 font-serif text-[32px] leading-[1.02] tracking-[-0.025em] text-ink">
                Every meeting, <em className="italic text-accent">remembered.</em>
              </h1>
            </div>

            <div className="mt-5 flex rounded-full border border-line bg-paper-soft p-1 lg:mt-0" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={!isRegister}
                onClick={() => switchMode('login')}
                className={`h-9 flex-1 rounded-full text-[12px] font-medium transition-all ${
                  !isRegister ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isRegister}
                onClick={() => switchMode('register')}
                className={`h-9 flex-1 rounded-full text-[12px] font-medium transition-all ${
                  isRegister ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Create account
              </button>
            </div>

            <h2 className="mt-6 font-serif text-[28px] leading-tight tracking-[-0.02em] text-ink">
              {isRegister ? 'Create your workspace' : 'Welcome back'}
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-5 text-ink-muted">
              {isRegister
                ? 'A few details and your meeting library is ready.'
                : 'Sign in to open your meetings, notes, and action items.'}
            </p>

            <form onSubmit={(event) => void submit(event)} noValidate className="mt-6 space-y-4">
              {isRegister ? (
                <div>
                  <Label htmlFor="auth-name" className="mb-1.5">
                    Name
                  </Label>
                  <Input
                    id="auth-name"
                    name="name"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value)
                      setError(null)
                    }}
                    placeholder="Alex Morgan"
                    autoComplete="name"
                    maxLength={100}
                    disabled={submitting}
                  />
                </div>
              ) : null}

              <div>
                <Label htmlFor="auth-email" className="mb-1.5">
                  Email
                </Label>
                <Input
                  id="auth-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    setError(null)
                  }}
                  placeholder="you@company.com"
                  autoComplete="email"
                  disabled={submitting}
                />
              </div>

              <div>
                <Label htmlFor="auth-password" className="mb-1.5">
                  Password
                </Label>
                <Input
                  id="auth-password"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    setError(null)
                  }}
                  placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  minLength={isRegister ? 8 : undefined}
                  maxLength={72}
                  disabled={submitting}
                />
                {isRegister ? (
                  <p className="mt-1.5 text-[11px] leading-4 text-ink-muted">
                    Use 8–72 characters. The backend stores only a bcrypt hash.
                  </p>
                ) : null}
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[12px] leading-5 text-danger"
                >
                  {error}
                </div>
              ) : null}

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                {submitting
                  ? isRegister
                    ? 'Creating account…'
                    : 'Signing in…'
                  : isRegister
                    ? 'Create account'
                    : 'Sign in'}
              </Button>
            </form>

            <p className="mt-5 text-center text-[11.5px] text-ink-muted">
              {isRegister ? 'Already have an account?' : 'New to Meetly?'}{' '}
              <button
                type="button"
                onClick={() => switchMode(isRegister ? 'login' : 'register')}
                className="font-medium text-accent-deep underline-offset-2 hover:underline"
              >
                {isRegister ? 'Sign in instead' : 'Create an account'}
              </button>
            </p>
          </Card>
        </div>
      </main>
    </div>
  )
}
