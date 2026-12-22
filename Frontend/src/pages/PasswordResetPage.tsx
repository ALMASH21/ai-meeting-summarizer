import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Loader2, MailCheck, ShieldCheck } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Logo } from '../components/layout/Logo'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input, Label } from '../components/ui/Field'
import { authApi } from '../lib/api'

function PasswordResetShell({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="px-5 py-5 sm:px-8 lg:px-12">
        <Link to="/" className="inline-flex rounded-md focus-ring">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-10 sm:px-6">
        <Card className="w-full max-w-md p-6 shadow-card sm:p-8">
          <p className="eyebrow flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            Account recovery
          </p>
          <h1 className="mt-4 font-serif text-[30px] leading-tight tracking-[-0.02em] text-ink">
            {title}
          </h1>
          <p className="mt-2 text-[12.5px] leading-5 text-ink-muted">{description}</p>
          {children}
        </Card>
      </main>
    </div>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError(null)
    setMessage(null)
    try {
      const result = await authApi.requestPasswordReset(email.trim())
      setMessage(result.message)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not request a password reset. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PasswordResetShell
      title="Forgot your password?"
      description="Enter the email you use for your account."
    >
      <form onSubmit={(event) => void submit(event)} noValidate className="mt-6 space-y-4">
        <div>
          <Label htmlFor="forgot-email" className="mb-1.5">
            Email
          </Label>
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email address"
            maxLength={254}
            disabled={submitting}
          />
        </div>
        {message ? (
          <p
            role="status"
            className="rounded-xl border border-success/20 bg-success-soft px-3.5 py-2.5 text-[12px] leading-5 text-success"
          >
            {message}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[12px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={submitting || !email.trim()}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailCheck className="h-4 w-4" />}
          Send reset link
        </Button>
      </form>
      <Link
        to="/"
        className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to sign in
      </Link>
    </PasswordResetShell>
  )
}

export function ResetPasswordPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!message) return
    const timeoutId = window.setTimeout(() => navigate('/', { replace: true }), 1800)
    return () => window.clearTimeout(timeoutId)
  }, [message, navigate])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    if (password !== confirmPassword) {
      setError('Passwords must match.')
      return
    }
    setSubmitting(true)
    setError(null)
    setMessage(null)
    try {
      await authApi.resetPassword({ token, password })
      setMessage('Your password has been reset. Redirecting you to sign in…')
      setSearchParams({}, { replace: true })
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not reset your password. Request a new reset link.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PasswordResetShell
      title="Set a new password"
      description="Choose a new password with 8–72 characters. Your reset link works once and expires after 30 minutes."
    >
      {token || message ? (
        <form onSubmit={(event) => void submit(event)} noValidate className="mt-6 space-y-4">
          <div>
            <Label htmlFor="reset-password" className="mb-1.5">
              New password
            </Label>
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              minLength={8}
              maxLength={72}
              disabled={submitting || Boolean(message)}
            />
          </div>
          <div>
            <Label htmlFor="confirm-password" className="mb-1.5">
              Confirm new password
            </Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Enter your new password again"
              minLength={8}
              maxLength={72}
              disabled={submitting || Boolean(message)}
            />
          </div>
          {message ? (
            <p
              role="status"
              className="rounded-xl border border-success/20 bg-success-soft px-3.5 py-2.5 text-[12px] leading-5 text-success"
            >
              {message}
            </p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[12px] leading-5 text-danger"
            >
              {error}
            </p>
          ) : null}
          {!message ? (
            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={submitting || password.length < 8 || !confirmPassword}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              Reset password
            </Button>
          ) : null}
        </form>
      ) : (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[12px] leading-5 text-danger"
        >
          This reset link is invalid. Request a new one to continue.
        </p>
      )}
      <Link
        to={message ? '/' : '/forgot-password'}
        className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {message ? 'Back to sign in' : 'Request a new link'}
      </Link>
    </PasswordResetShell>
  )
}
