import { useEffect, useState } from 'react'
import type { ActionItemWithMeeting } from '../../types'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Input, Label, Select, Switch, Textarea } from '../ui/Field'
import { TEAM_MEMBERS } from '../../data/team'
import { useMeetings } from '../../hooks/useMeetings'
import { useToast } from '../../hooks/useToast'

function toDateInputValue(iso: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function fromDateInputValue(value: string): string {
  return new Date(`${value}T17:00:00`).toISOString()
}

interface EditActionItemModalProps {
  item: ActionItemWithMeeting | null
  onClose: () => void
}

export function EditActionItemModal({ item, onClose }: EditActionItemModalProps) {
  const { updateActionItem } = useMeetings()
  const { toast } = useToast()
  const [task, setTask] = useState('')
  const [assignee, setAssignee] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [completed, setCompleted] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!item) return
    setTask(item.task)
    setAssignee(item.assignee)
    setDueDate(toDateInputValue(item.dueDate))
    setCompleted(item.completed)
    setSaving(false)
  }, [item])

  // A backend action item can carry an assignee that is not in the local list
  // (for example an AI-generated owner). Keep it selectable so opening the
  // editor never silently swaps the owner for the first team member.
  const assigneeOptions =
    assignee && !TEAM_MEMBERS.includes(assignee) ? [assignee, ...TEAM_MEMBERS] : TEAM_MEMBERS

  const save = async () => {
    if (!item || saving || !task.trim()) return
    setSaving(true)
    const saved = await updateActionItem(item.meetingId, item.id, {
      task: task.trim(),
      assignee,
      dueDate: dueDate ? fromDateInputValue(dueDate) : '',
      completed,
    })
    setSaving(false)
    if (!saved) return
    toast('Action item updated.')
    onClose()
  }

  return (
    <Modal
      open={Boolean(item)}
      onClose={saving ? () => undefined : onClose}
      title="Edit action item"
      description={item ? `From “${item.meetingTitle}”` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={saving || !task.trim()}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="action-task" className="mb-1.5">
            Task
          </Label>
          <Textarea
            id="action-task"
            value={task}
            onChange={(event) => setTask(event.target.value)}
            maxLength={180}
            placeholder="Describe the follow-up"
            className="min-h-[80px]"
            disabled={saving}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="action-assignee" className="mb-1.5">
              Assigned to
            </Label>
            <Select
              id="action-assignee"
              value={assignee}
              onChange={(event) => setAssignee(event.target.value)}
              disabled={saving}
            >
              <option value="">Unassigned</option>
              {assigneeOptions.map((member) => (
                <option key={member} value={member}>
                  {member}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="action-due" className="mb-1.5">
              Due date
            </Label>
            <Input
              id="action-due"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              disabled={saving}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-paper-soft/60 px-4 py-3.5">
          <div>
            <p className="text-[13px] font-medium text-ink">Completed</p>
            <p className="mt-0.5 text-[11px] leading-4 text-ink-muted">
              Mark this follow-up as done. You can undo it at any time.
            </p>
          </div>
          <Switch
            checked={completed}
            onChange={setCompleted}
            disabled={saving}
            label="Mark as completed"
          />
        </div>
      </div>
    </Modal>
  )
}
