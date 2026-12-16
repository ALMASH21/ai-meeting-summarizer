import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { DashboardPage } from './pages/DashboardPage'
import { RecordingPage } from './pages/RecordingPage'
import { SummaryPage } from './pages/SummaryPage'
import { MeetingsPage } from './pages/MeetingsPage'
import { NotesPage } from './pages/NotesPage'
import { ActionItemsPage } from './pages/ActionItemsPage'
import { SettingsPage } from './pages/SettingsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { MeetingsProvider } from './hooks/useMeetings'
import { ToastProvider } from './hooks/useToast'

export default function App() {
  return (
    <BrowserRouter>
      <MeetingsProvider>
        <ToastProvider>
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
        </ToastProvider>
      </MeetingsProvider>
    </BrowserRouter>
  )
}
