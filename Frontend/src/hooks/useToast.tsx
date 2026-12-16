import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '../utils/cn'

type ToastTone = 'success' | 'info' | 'error'

interface Toast {
  id: number
  message: string
  tone: ToastTone
}

interface ToastContextValue {
  toast: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const ICONS = {
  success: CheckCircle2,
  info: Info,
  error: AlertTriangle,
} as const

const TONES = {
  success: 'text-[#A9C7B0]',
  info: 'text-accent-soft',
  error: 'text-[#F0B7AC]',
} as const

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const remove = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = Date.now() + Math.random()
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }])
      window.setTimeout(() => remove(id), 4200)
    },
    [remove],
  )

  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
        {toasts.map((item) => {
          const Icon = ICONS[item.tone]
          return (
            <div
              key={item.id}
              className="pointer-events-auto flex animate-fade-in-up items-start gap-3 rounded-2xl border border-ink/10 bg-ink px-4 py-3.5 shadow-lift"
            >
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', TONES[item.tone])} />
              <p className="flex-1 text-[12.5px] leading-5 text-paper-soft/90">{item.message}</p>
              <button
                type="button"
                onClick={() => remove(item.id)}
                aria-label="Dismiss notification"
                className="rounded-full p-0.5 text-paper/40 transition-colors hover:text-paper"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
