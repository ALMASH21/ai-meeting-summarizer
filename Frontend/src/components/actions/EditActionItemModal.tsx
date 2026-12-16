import { useEffect, useState } from 'react'
import type { ActionItemWithMeeting } from '../../types'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Input, Label, Select, Switch, Textarea } from '../ui/Field'
import { TEAM_MEMBERS } from '../../data/team'
import { useMeetings } from '../../hooks/useMeetings'
import { useToast } from '../../hooks/useToast'

function toDateInputValue(iso: string): string {
  const date = new Date(iso)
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
  const [assignee, setAssignee] = useState(TEAM_MEMBERS[0])
  const [dueDate, setDueDate] = useState('')
  const [completed, setCompleted] = useState(false)

  useEffect(() => {
    if (!item) return
    setTask(item.task)
    setAssignee(item.assignee)
    setDueDate(toDateInputValue(item.dueDate))
    setCompleted(item.completed)
  }, [item])

  const save = () => {
    if (!item || !task.trim() || !dueDate) return
    updateActionItem(item.meetingId, item.id, {
      task: task.trim(),
      assignee,
      dueDate: fromDateInputValue(dueDate),
      completed,
    })
    toast('Action item updated.')
    onClose()
  }

  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title="Edit action item"
      description={item ? `From “${item.meetingTitle}”` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!task.trim() || !dueDate}>
            Save changes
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
            >
              {TEAM_MEMBERS.map((member) => (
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
          <Switch checked={completed} onChange={setCompleted} label="Mark as completed" />
        </div>
      </div>
    </Modal>
  )
}
