import type { Meeting } from '../types'
import { formatDate, formatDuration, formatTime, formatTimestamp } from './format'

export function downloadFile(filename: string, content: string, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the legacy path below.
  }

  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const copied = document.execCommand('copy')
    textarea.remove()
    return copied
  } catch {
    return false
  }
}

export function meetingToText(meeting: Meeting): string {
  const lines: string[] = []
  lines.push(meeting.title)
  lines.push(
    `${formatDate(meeting.date)} · ${formatTime(meeting.date)} · ${formatDuration(meeting.duration)}`,
  )
  lines.push(`Participants: ${meeting.participants.map((person) => person.name).join(', ')}`)
  lines.push('')
  lines.push('AI SUMMARY')
  lines.push(meeting.summary)
  lines.push('')
  lines.push('KEY DISCUSSION POINTS')
  meeting.keyPoints.forEach((point) => lines.push(`- ${point}`))
  lines.push('')
  lines.push('DECISIONS MADE')
  meeting.decisions.forEach((decision) => lines.push(`- ${decision}`))
  lines.push('')
  lines.push('ACTION ITEMS')
  meeting.actionItems.forEach((item) => {
    lines.push(
      `- [${item.completed ? 'x' : ' '}] ${item.task} — ${item.assignee} — due ${formatDate(item.dueDate)}`,
    )
  })
  if (meeting.notes.trim()) {
    lines.push('')
    lines.push('NOTES')
    lines.push(meeting.notes)
  }
  lines.push('')
  lines.push('FULL TRANSCRIPT')
  meeting.transcript.forEach((line) => {
    lines.push(`[${formatTimestamp(line.timestamp)}] ${line.speaker}: ${line.text}`)
  })
  return lines.join('\n')
}

export function meetingShareLink(meetingId: string): string {
  if (typeof window === 'undefined') return `/meetings/${meetingId}`
  return `${window.location.origin}/meetings/${meetingId}`
}
