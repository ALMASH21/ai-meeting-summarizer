import type { ActivityPoint, Meeting } from '../types'
import { addDays, formatDate } from './format'

function startOfWeek(date: Date): Date {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const offset = (day.getDay() + 6) % 7
  return addDays(day, -offset)
}

export function buildActivitySeries(meetings: Meeting[], weeks = 8): ActivityPoint[] {
  const thisWeek = startOfWeek(new Date())
  return Array.from({ length: weeks }, (_, index) => {
    const weekStart = addDays(thisWeek, -(weeks - 1 - index) * 7)
    const weekEnd = addDays(weekStart, 7)
    const inWeek = meetings.filter((meeting) => {
      const date = new Date(meeting.date)
      return date >= weekStart && date < weekEnd
    })
    const seconds = inWeek.reduce((total, meeting) => total + meeting.duration, 0)
    return {
      week: formatDate(weekStart.toISOString(), { month: 'short', day: 'numeric' }),
      meetings: inWeek.length,
      hours: Math.round((seconds / 3600) * 10) / 10,
    }
  })
}
