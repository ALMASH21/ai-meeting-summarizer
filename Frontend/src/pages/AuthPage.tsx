import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '../components/layout/Logo'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input, Label } from '../components/ui/Field'
import { useAuth } from '../hooks/useAuth'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string
            callback: (response: { credential: string }) => void
          }) => void
          renderButton: (
            parent: HTMLElement,
            options: {
              theme: 'outline'
              size: 'large'
              text: 'signin_with'
              shape: 'rectangular'
              width: number
            },
          ) => void
        }
      }
    }
  }
}

type Mode = 'login' | 'register'

const HIGHLIGHTS = [
  'Meeting summaries, key points, and decisions in one calm timeline.',
  'Every follow-up tracked with an owner, due date, and completion state.',
  'Notes stay attached to each meeting so context never gets lost.',
]

export function AuthPage() {
  const { login, register, loginWithGoogle } = useAuth()
  const googleButtonRef = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

  const isRegister = mode === 'register'

  const switchMode = (next: Mode) => {
    if (next === mode || submitting) return
    setMode(next)
    setError(null)
    setPassword('')
    setShowPassword(false)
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

  const handleGoogleCredential = useCallback(async (credential: string) => {
    if (!credential) {
      setError('Google sign-in did not return a credential. Please try again.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      await loginWithGoogle(credential)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }, [loginWithGoogle])

  useEffect(() => {
    const button = googleButtonRef.current
    if (!button || !googleClientId) return

    let cancelled = false
    const renderGoogleButton = () => {
      if (cancelled || !window.google?.accounts.id) return
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: ({ credential }) => void handleGoogleCredential(credential),
      })
      window.google.accounts.id.renderButton(button, {
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        shape: 'rectangular',
        width: Math.min(button.clientWidth || 320, 400),
      })
    }
    const handleScriptError = () => {
      setError('Could not load Google sign-in. Please refresh and try again.')
    }

    let script = document.querySelector<HTMLScriptElement>('script[data-google-identity]')
    if (window.google?.accounts.id) {
      renderGoogleButton()
    } else {
      if (!script) {
        script = document.createElement('script')
        script.src = 'https://accounts.google.com/gsi/client'
        script.async = true
        script.defer = true
        script.dataset.googleIdentity = 'true'
      }
      script.addEventListener('load', renderGoogleButton)
      script.addEventListener('error', handleScriptError)
      if (!script.isConnected) document.head.appendChild(script)
    }

    return () => {
      cancelled = true
      script?.removeEventListener('load', renderGoogleButton)
      script?.removeEventListener('error', handleScriptError)
    }
  }, [googleClientId, handleGoogleCredential])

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

            <div className="relative mt-5 flex rounded-full border border-line bg-paper-soft p-1 lg:mt-0" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={!isRegister}
                onClick={() => switchMode('login')}
                className={`h-9 flex-1 rounded-full text-[12px] font-medium transition-colors duration-300 ${
                  !isRegister ? 'border border-accent/30 bg-[#E8B49B] text-accent-deep shadow-sm' : 'border border-transparent text-ink-muted'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isRegister}
                onClick={() => switchMode('register')}
                className={`h-9 flex-1 rounded-full text-[12px] font-medium transition-colors duration-300 ${
                  isRegister ? 'border border-accent/30 bg-[#E8B49B] text-accent-deep shadow-sm' : 'border border-transparent text-ink-muted'
                }`}
              >
                Create account
              </button>
            </div>

            <div key={`heading-${mode}`} className="auth-mode-enter">
              <h2 className="mt-6 font-serif text-[28px] leading-tight tracking-[-0.02em] text-ink">
                {isRegister ? 'Create your workspace' : 'Welcome back'}
              </h2>
              <p className="mt-1.5 text-[12.5px] leading-5 text-ink-muted">
                {isRegister
                  ? 'A few details and your meeting library is ready.'
                  : 'Sign in to open your meetings, notes, and action items.'}
              </p>
            </div>

            <form
              key={`form-${mode}`}
              onSubmit={(event) => void submit(event)}
              noValidate
              className="auth-mode-enter mt-6 space-y-4"
            >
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
                    placeholder="Enter your name"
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
                  placeholder="Enter your email address"
                  autoComplete="email"
                  disabled={submitting}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <Label htmlFor="auth-password">Password</Label>
                  {!isRegister ? (
                    <Link
                      to="/forgot-password"
                      className="text-[11px] font-medium text-accent-deep underline-offset-2 hover:underline"
                    >
                      Forgot password?
                    </Link>
                  ) : null}
                </div>
                <div className="relative">
                  <Input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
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
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    disabled={submitting}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-paper-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {isRegister ? (
                  <p className="mt-1.5 text-[11px] leading-4 text-ink-muted">
                    Use 8–72 characters. Avoid reusing a password from another account.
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

            <div className="mt-5">
              <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                <span className="h-px flex-1 bg-line" />
                or continue with
                <span className="h-px flex-1 bg-line" />
              </div>
              {googleClientId ? (
                <div ref={googleButtonRef} className="mt-4 flex min-h-10 justify-center" />
              ) : (
                <div className="mt-4">
                  <button
                    type="button"
                    disabled
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface text-[12px] font-medium text-ink-muted"
                  >
                    <GoogleMark />
                    Sign in with Google
                  </button>
                  <p className="mt-2 text-center text-[10px] text-ink-faint">
                    Add VITE_GOOGLE_CLIENT_ID to enable Google sign-in.
                  </p>
                </div>
              )}
            </div>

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

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-4 w-4">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.65 5.93c4.47-4.13 7.12-10.2 7.12-17.58Z" transform="translate(0 4)" />
      <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" transform="translate(0 4)" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.65-5.93c-2.13 1.43-4.86 2.28-8.25 2.28-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" transform="translate(0 -4)" />
    </svg>
  )
}
