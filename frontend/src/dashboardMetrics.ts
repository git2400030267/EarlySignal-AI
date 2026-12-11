import type { AlertRecord, StaffRole, Student } from './types'

export type AttentionPriority = 'all' | 'high' | 'moderate'
export type AttentionReviewStatus = 'all' | AlertRecord['review_status']

export interface AttentionFilters {
  priority: AttentionPriority
  program: string
  reviewStatus: AttentionReviewStatus
  search: string
}

export interface AttentionSummary {
  studentsMonitored: number
  studentsFlagged: number
  highPriorityAlerts: number
  moderatePriorityAlerts: number
  studentsWithoutCurrentAlerts: number
}

export function summarizeAttention(students: Student[], alerts: AlertRecord[]): AttentionSummary {
  const pending = alerts.filter((alert) => alert.review_status === 'needs_review')
  const flaggedIds = new Set(pending.map((alert) => alert.student_id))
  return {
    studentsMonitored: students.length,
    studentsFlagged: flaggedIds.size,
    highPriorityAlerts: pending.filter((alert) => alert.severity === 'high').length,
    moderatePriorityAlerts: pending.filter((alert) => alert.severity === 'moderate').length,
    studentsWithoutCurrentAlerts: Math.max(0, students.length - flaggedIds.size),
  }
}

export function filterAttentionAlerts(
  alerts: AlertRecord[],
  students: Student[],
  filters: AttentionFilters,
): AlertRecord[] {
  const studentsById = new Map(students.map((student) => [student.id, student]))
  const needle = filters.search.trim().toLocaleLowerCase()
  return alerts
    .filter((alert) => filters.reviewStatus === 'all' || alert.review_status === filters.reviewStatus)
    .filter((alert) => filters.priority === 'all' || alert.severity === filters.priority)
    .filter((alert) => filters.program === 'all' || studentsById.get(alert.student_id)?.program === filters.program)
    .filter((alert) => {
      if (!needle) return true
      const student = studentsById.get(alert.student_id)
      return `${alert.student_id} ${alert.student_code} ${student?.display_name ?? ''}`
        .toLocaleLowerCase()
        .includes(needle)
    })
    .sort((left, right) =>
      (left.severity === right.severity ? 0 : left.severity === 'high' ? -1 : 1)
      || new Date(right.created_at).getTime() - new Date(left.created_at).getTime(),
    )
}

export function canRunEarlyWarningScan(role: StaffRole) {
  return role === 'advisor' || role === 'admin'
}
