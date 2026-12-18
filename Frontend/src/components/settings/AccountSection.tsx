import { useState } from 'react'
import { AlertTriangle, Download, LogOut, Shield } from 'lucide-react'
import { SectionCard, SettingRow } from './Section'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { Input, Label } from '../ui/Field'
import { Modal } from '../ui/Modal'
import { useAuth } from '../../hooks/useAuth'
import { useMeetings } from '../../hooks/useMeetings'
import { useToast } from '../../hooks/useToast'
import { downloadFile } from '../../utils/export'

export function AccountSection() {
  const { user, logout } = useAuth()
  const { meetings } = useMeetings()
  const { toast } = useToast()
  const [deleteOpen, setDeleteOpen] = useState(false)

  const totalSeconds = meetings.reduce((total, meeting) => total + meeting.duration, 0)
  const hours = (totalSeconds / 3600).toFixed(1)
  const roleLabel = user?.role === 'admin' ? 'Admin' : 'Member'
  const workspaceName = user?.name ? `${user.name.trim().split(/\s+/)[0]}'s workspace` : 'My workspace'

  const exportData = () => {
    downloadFile(
      'meetly-data-export.json',
      JSON.stringify({ exportedAt: new Date().toISOString(), user, meetings }, null, 2),
      'application/json',
    )
    toast('Workspace data exported.')
  }

  return (
    <SectionCard
      icon={Shield}
      title="Account & workspace"
      description="Your account, data, and workspace-level controls."
    >
      <div className="border-b border-line/70 px-5 py-5 sm:px-6">
        <div className="rounded-2xl border border-accent/20 bg-accent-wash p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Badge tone="brand">{roleLabel}</Badge>
              <p className="mt-2.5 font-serif text-[22px] leading-tight tracking-[-0.015em] text-accent-deep">
                {user?.name ?? 'Your account'}
              </p>
              <p className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-accent-deep/70">
                {user?.email ?? 'No email on file'}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => toast('Plans and billing are not part of the Meetly backend yet.', 'info')}
            >
              Plan &amp; billing
            </Button>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.08em]">
              <span className="text-accent-deep/70">Recorded time on file</span>
              <span className="text-accent-deep">
                {meetings.length} {meetings.length === 1 ? 'meeting' : 'meetings'}
              </span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-5 text-accent-deep/80">
              {hours} {hours === '1.0' ? 'hour' : 'hours'} of simulated recordings saved to your
              account on the Meetly backend.
            </p>
          </div>
        </div>
      </div>

      <SettingRow
        label="Workspace name"
        description="Derived from your account name: the backend has no workspace entity or rename endpoint yet."
      >
        <div className="flex flex-wrap gap-2">
          <Input
            id="workspace-name"
            value={workspaceName}
            readOnly
            disabled
            className="min-w-[180px] flex-1"
          />
          <Button
            variant="secondary"
            onClick={() =>
              toast('Workspace renaming is not exposed by the Meetly backend yet.', 'info')
            }
          >
            Save
          </Button>
        </div>
      </SettingRow>

      <SettingRow
        label="Export workspace data"
        description="Download your account details and every meeting, transcript, and action item as JSON."
      >
        <Button variant="secondary" size="sm" onClick={exportData}>
          <Download className="h-3.5 w-3.5" />
          Export
        </Button>
      </SettingRow>

      <SettingRow
        label="Sign out"
        description="Clear the saved session token from this browser."
      >
        <Button variant="secondary" size="sm" onClick={logout}>
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </Button>
      </SettingRow>

      <SettingRow
        label="Delete account"
        description="The Meetly backend does not expose an account-deletion endpoint yet."
      >
        <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
          Delete account
        </Button>
      </SettingRow>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your account"
        description="Account deletion is not available yet."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              Close
            </Button>
            <Button variant="danger" disabled title="The backend has no account-deletion endpoint">
              Delete account
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-xl border border-warning/20 bg-warning-soft px-4 py-3 text-[12px] leading-5 text-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            The Meetly backend currently has no endpoint for deleting users or their data, so this
            action is disabled rather than simulated.
          </div>
          <div>
            <Label htmlFor="delete-account-email" className="mb-1.5">
              Signed in as
            </Label>
            <Input id="delete-account-email" value={user?.email ?? '—'} readOnly disabled />
          </div>
        </div>
      </Modal>
    </SectionCard>
  )
}
