import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from '../components/layout/Sidebar'
import { Topbar } from '../components/layout/Topbar'
import { Button } from '../components/ui/Button'
import { useMeetings } from '../hooks/useMeetings'

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { pathname } = useLocation()
  const { loadError, loading, reloadMeetings } = useMeetings()

  useEffect(() => {
    setSidebarOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  return (
    <div className="min-h-screen bg-paper">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-[268px]">
        <Topbar onMenu={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-[1320px] px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
          {loadError ? (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/20 bg-danger-soft px-4 py-3 text-[12.5px] leading-5 text-danger"
            >
              <span>{loadError}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void reloadMeetings()}
                disabled={loading}
              >
                {loading ? 'Retrying…' : 'Retry'}
              </Button>
            </div>
          ) : null}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
