export type StaffRole = 'advisor' | 'support_staff' | 'admin'

export interface StaffIdentity {
  identity: string
  role: StaffRole
}

export interface EngagementValues {
  attendance_pct: number
  assignment_completion_pct: number
  learning_engagement_pct: number
}

export interface EngagementRecord extends EngagementValues {
  period: 'previous' | 'current'
  recorded_at: string
}

export interface Student {
  id: number
  student_code: string
  display_name: string
  program: string
  year_of_study: number
  previous_engagement: EngagementValues
  current_engagement: EngagementValues
}

export interface StudentDetail extends Student {
  engagement_history: EngagementRecord[]
}

export type IndicatorKey = keyof EngagementValues

export interface AlertIndicator {
  indicator: IndicatorKey
  previous_value: number
  current_value: number
  change_pp: number
}

export interface AlertRecord {
  id: string
  student_id: number
  student_code: string
  severity: 'moderate' | 'high'
  triggered_indicators: AlertIndicator[]
  explanation: string
  review_status: 'needs_review' | 'approved' | 'dismissed'
  created_at: string
}

export interface AlertGenerationResult {
  generated_count: number
  duplicate_count: number
  skipped_invalid_count: number
  alerts: AlertRecord[]
}

export interface AlertReviewResult {
  alert: AlertRecord
  decision: 'approved' | 'dismissed'
  reviewer_identity: string
  reviewer_role: StaffRole
  review_note: string
  reviewed_at: string
  case_ref: string | null
}

export type CaseStatus = 'open' | 'in_progress' | 'waiting_on_student' | 'resolved' | 'closed'

export interface SupportCase {
  case_ref: string
  alert_id: string
  assigned_team: string
  priority: 'standard' | 'high'
  status: CaseStatus
  integration_mode: 'local_simulation' | 'servicenow'
  latest_outcome: string | null
  created_at: string
}

export interface AuditEvent {
  id: number
  action: string
  actor_identity: string
  actor_role: StaffRole
  details: Record<string, unknown>
  created_at: string
}

export interface SupportCaseDetail extends SupportCase {
  audit_history: AuditEvent[]
}

export interface IntegrationStatus {
  mode: 'local_simulation' | 'servicenow'
  label: string
}
