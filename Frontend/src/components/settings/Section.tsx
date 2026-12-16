import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardHeader } from '../ui/Card'

interface SectionCardProps {
  icon: LucideIcon
  title: string
  description: string
  children: ReactNode
  footer?: ReactNode
}

export function SectionCard({ icon, title, description, children, footer }: SectionCardProps) {
  return (
    <Card className="overflow-hidden">
      <CardHeader icon={icon} title={title} description={description} />
      <div>{children}</div>
      {footer ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/70 bg-paper-soft/60 px-5 py-3.5 sm:px-6">
          {footer}
        </div>
      ) : null}
    </Card>
  )
}

interface SettingRowProps {
  label: string
  description?: string
  children: ReactNode
  htmlFor?: string
}

export function SettingRow({ label, description, children, htmlFor }: SettingRowProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-5 py-4 last:border-0 sm:px-6">
      <div className="min-w-0 max-w-[62%]">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-ink">
          {label}
        </label>
        {description ? (
          <p className="mt-0.5 text-[11px] leading-4 text-ink-muted">{description}</p>
        ) : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}
