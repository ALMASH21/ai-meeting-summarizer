import { useState } from 'react'
import { AlertTriangle, Download, RotateCcw, Shield } from 'lucide-react'
import { SectionCard, SettingRow } from './Section'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { Input, Label } from '../ui/Field'
import { Modal } from '../ui/Modal'
import { DEMO_USER } from '../../data/meetings'
import { useMeetings } from '../../hooks/useMeetings'
import { useToast } from '../../hooks/useToast'
import { downloadFile } from '../../utils/export'

export function AccountSection() {
  const { meetings, resetDemoData } = useMeetings()
  const { toast } = useToast()
  const [workspace, setWorkspace] = useState('Meetly AI')
  const [resetOpen, setResetOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  const exportData = () => {
    downloadFile(
      'meetly-data-export.json',
      JSON.stringify({ exportedAt: new Date().toISOString(), meetings }, null, 2),
      'application/json',
    )
    toast('Workspace data exported.')
  }

  const confirmReset = () => {
    resetDemoData()
    setResetOpen(false)
    toast('Demo data restored.')
  }

  return (
    <SectionCard
      icon={Shield}
      title="Account & workspace"
      description="Plan, data, and workspace-level controls."
    >
      <div className="border-b border-line/70 px-5 py-5 sm:px-6">
        <div className="rounded-2xl border border-accent/20 bg-accent-wash p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Badge tone="brand">{DEMO_USER.plan}</Badge>
              <p className="mt-2.5 font-serif text-[22px] leading-tight tracking-[-0.015em] text-accent-deep">
                Business plan
              </p>
              <p className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-accent-deep/70">
                $18 per user / month · billed annually
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => toast('Billing is managed by your workspace admin.', 'info')}
            >
              Manage billing
            </Button>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.08em]">
              <span className="text-accent-deep/70">Recording hours</span>
              <span className="text-accent-deep">12.4 of 40 used</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-accent-deep/10">
              <div className="h-full w-[31%] rounded-full bg-accent" />
            </div>
          </div>
        </div>
      </div>

      <div className="border-b border-line/70 px-5 py-5 sm:px-6">
        <Label htmlFor="workspace-name" className="mb-1.5">
          Workspace name
        </Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="workspace-name"
            value={workspace}
            onChange={(event) => setWorkspace(event.target.value)}
            className="min-w-[220px] flex-1"
          />
          <Button variant="secondary" onClick={() => toast('Workspace name updated.')}>
            Save
          </Button>
        </div>
      </div>

      <SettingRow
        label="Export workspace data"
        description="Download every meeting, transcript, and action item as JSON."
      >
        <Button variant="secondary" size="sm" onClick={exportData}>
          <Download className="h-3.5 w-3.5" />
          Export
        </Button>
      </SettingRow>

      <SettingRow
        label="Reset demo data"
        description="Restore the original sample meetings and discard your changes."
      >
        <Button variant="secondary" size="sm" onClick={() => setResetOpen(true)}>
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </Button>
      </SettingRow>

      <SettingRow
        label="Delete account"
        description="Permanently remove your account and all workspace data."
      >
        <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
          Delete account
        </Button>
      </SettingRow>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset demo data?"
        description="This restores the original sample meetings and discards your edits, notes, and new recordings."
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmReset}>
              Reset data
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/20 bg-warning-soft px-4 py-3 text-[12px] leading-5 text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          This cannot be undone. Export your data first if you want to keep a copy.
        </div>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false)
          setConfirmText('')
        }}
        title="Delete your account"
        description="This is a demo workspace, so account deletion is not available."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setDeleteOpen(false)
                setConfirmText('')
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={confirmText !== 'DELETE'}
              onClick={() => {
                setDeleteOpen(false)
                setConfirmText('')
                toast('Account deletion is disabled in the demo workspace.', 'info')
              }}
            >
              Delete account
            </Button>
          </>
        }
      >
        <div>
          <Label htmlFor="delete-confirm" className="mb-1.5">
            Type DELETE to confirm
          </Label>
          <Input
            id="delete-confirm"
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder="DELETE"
            autoComplete="off"
          />
        </div>
      </Modal>
    </SectionCard>
  )
}
