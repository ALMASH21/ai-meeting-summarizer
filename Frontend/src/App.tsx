import { Loader2 } from 'lucide-react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { DashboardPage } from './pages/DashboardPage'
import { RecordingPage } from './pages/RecordingPage'
import { SummaryPage } from './pages/SummaryPage'
import { MeetingsPage } from './pages/MeetingsPage'
import { NotesPage } from './pages/NotesPage'
import { ActionItemsPage } from './pages/ActionItemsPage'
import { SettingsPage } from './pages/SettingsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { AuthPage } from './pages/AuthPage'
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordResetPage'
import { Logo } from './components/layout/Logo'
import { MeetingsProvider } from './hooks/useMeetings'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { ToastProvider } from './hooks/useToast'

function BootScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper">
      <Logo />
      <span className="inline-flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink-faint">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Loading your workspace
      </span>
    </div>
  )
}

/** Only mounted for an authenticated user, so every login starts from fresh API data. */
function Workspace() {
  return (
    <MeetingsProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="record" element={<RecordingPage />} />
          <Route path="meetings" element={<MeetingsPage />} />
          <Route path="meetings/:id" element={<SummaryPage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="action-items" element={<ActionItemsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </MeetingsProvider>
  )
}

function AuthGate() {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  if (pathname === '/forgot-password') return <ForgotPasswordPage />
  if (pathname === '/reset-password') return <ResetPasswordPage />
  if (loading) return <BootScreen />
  if (!user) return <AuthPage />
  return <Workspace />
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AuthGate />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
