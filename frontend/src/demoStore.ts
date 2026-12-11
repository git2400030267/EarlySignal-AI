import type {
  AlertGenerationResult, AlertRecord, AlertReviewResult, CaseStatus, EngagementRecord,
  IntegrationStatus, StaffIdentity, Student, StudentDetail, SupportCase, SupportCaseDetail,
} from './types'

const STORE_KEY = 'earlysig.synthetic-demo.v1'
const DEMO_IDENTITY: StaffIdentity = { identity: 'demo-advisor', role: 'admin' }
const now = Date.now()
const date = (daysAgo: number) => new Date(now - daysAgo * 86_400_000).toISOString()

const students: Student[] = [
  student(1, 'Avery Chen', 'Computer Science', 2, [96, 92, 90], [72, 86, 83]),
  student(2, 'Jordan Patel', 'Biology', 1, [91, 88, 86], [89, 65, 83]),
  student(3, 'Morgan Rivera', 'Economics', 3, [92, 90, 88], [70, 66, 68]),
  student(4, 'Taylor Kim', 'Psychology', 2, [94, 91, 90], [92, 89, 88]),
  student(5, 'Riley Thompson', 'Mathematics', 4, [88, 86, 84], [84, 81, 80]),
  student(6, 'Casey Singh', 'English', 1, [95, 90, 88], [93, 72, 86]),
  student(7, 'Cameron Brooks', 'Chemistry', 3, [90, 88, 85], [67, 84, 81]),
  student(8, 'Quinn Davis', 'History', 2, [86, 84, 82], [83, 81, 80]),
]

function student(id: number, display_name: string, program: string, year_of_study: number, previous: number[], current: number[]): Student {
  const values = (row: number[]) => ({ attendance_pct: row[0], assignment_completion_pct: row[1], learning_engagement_pct: row[2] })
  return {
    id,
    student_code: `SYN-DEMO-${String(id).padStart(3, '0')}`,
    display_name,
    program,
    year_of_study,
    previous_engagement: values(previous),
    current_engagement: values(current),
  }
}

const initialAlerts: AlertRecord[] = [
  makeAlert(1, ['attendance_pct'], 'high', 'A marked attendance decline crossed the high review threshold.', 'needs_review', 1),
  makeAlert(2, ['assignment_completion_pct'], 'moderate', 'Assignment completion declined enough to warrant a staff review.', 'needs_review', 2),
  makeAlert(3, ['attendance_pct', 'assignment_completion_pct', 'learning_engagement_pct'], 'high', 'Several engagement indicators declined together.', 'needs_review', 3),
  makeAlert(6, ['assignment_completion_pct'], 'moderate', 'Assignment completion has declined since the previous period.', 'dismissed', 8),
  makeAlert(7, ['attendance_pct'], 'high', 'A marked attendance decline crossed the high review threshold.', 'approved', 5),
]

function makeAlert(studentId: number, keys: (keyof Student['current_engagement'])[], severity: AlertRecord['severity'], explanation: string, review_status: AlertRecord['review_status'], daysAgo: number): AlertRecord {
  const studentRow = students.find((row) => row.id === studentId)!
  return {
    id: `demo-alert-${String(studentId).padStart(3, '0')}`,
    student_id: studentId,
    student_code: studentRow.student_code,
    severity,
    triggered_indicators: keys.map((indicator) => ({
      indicator,
      previous_value: studentRow.previous_engagement[indicator],
      current_value: studentRow.current_engagement[indicator],
      change_pp: Number((studentRow.current_engagement[indicator] - studentRow.previous_engagement[indicator]).toFixed(1)),
    })),
    explanation,
    review_status,
    created_at: date(daysAgo),
  }
}

interface DemoState { alerts: AlertRecord[]; cases: SupportCaseDetail[]; nextEventId: number }
let volatileState: DemoState | null = null
let storageUnavailable = false

function initialState(): DemoState {
  const sourceAlert = initialAlerts.find((alert) => alert.review_status === 'approved')!
  const caseRef = 'ES-DEMO-1042'
  return {
    alerts: structuredClone(initialAlerts),
    cases: [{
      case_ref: caseRef,
      alert_id: sourceAlert.id,
      assigned_team: 'Student Advising',
      priority: 'high',
      status: 'in_progress',
      integration_mode: 'local_simulation',
      latest_outcome: null,
      created_at: date(4),
      audit_history: [
        { id: 1, action: 'case_created', actor_identity: 'demo-advisor', actor_role: 'admin', details: { alert_id: sourceAlert.id, integration_mode: 'local_simulation' }, created_at: date(4) },
        { id: 2, action: 'case_status_updated', actor_identity: 'demo-support', actor_role: 'support_staff', details: { from_status: 'open', to_status: 'in_progress', follow_up_note: 'Initial outreach was planned.' }, created_at: date(3) },
      ],
    }],
    nextEventId: 3,
  }
}

function readState(): DemoState {
  if (storageUnavailable && volatileState) return structuredClone(volatileState)
  try {
    const value = localStorage.getItem(STORE_KEY)
    return value ? JSON.parse(value) as DemoState : initialState()
  } catch { return volatileState ? structuredClone(volatileState) : initialState() }
}

function writeState(state: DemoState) {
  volatileState = structuredClone(state)
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)) }
  catch { storageUnavailable = true /* Keep the demo interactive for this tab if browser storage is disabled. */ }
}

function requireDemoStaff(token: string) {
  if (!token) throw new Error('Demo workspace session is missing. Reload the demo to continue.')
}

const detailFor = (row: Student): StudentDetail => {
  const record = (period: EngagementRecord['period'], values: Student['current_engagement'], daysAgo: number): EngagementRecord => ({ period, ...values, recorded_at: date(daysAgo) })
  return { ...row, engagement_history: [record('previous', row.previous_engagement, 35), record('current', row.current_engagement, 5)] }
}

export async function verifyDemoStaff(_token: string) { return DEMO_IDENTITY }
export async function getDemoStudents() { return structuredClone(students) }
export async function getDemoStudent(id: number) {
  const row = students.find((studentRow) => studentRow.id === id)
  if (!row) throw new Error(`Student ${id} was not found in the synthetic demo.`)
  return detailFor(row)
}
export async function getDemoAlerts(token: string) { requireDemoStaff(token); return structuredClone(readState().alerts) }
export async function getDemoAlert(token: string, id: string) {
  requireDemoStaff(token)
  const alert = readState().alerts.find((row) => row.id === id)
  if (!alert) throw new Error(`Alert ${id} was not found in the demo.`)
  return structuredClone(alert)
}
export async function generateDemoAlerts(token: string): Promise<AlertGenerationResult> {
  requireDemoStaff(token)
  const state = readState()
  const pending = state.alerts.filter((alert) => alert.review_status === 'needs_review')
  return { generated_count: 0, duplicate_count: pending.length, skipped_invalid_count: 0, alerts: [] }
}
export async function reviewDemoAlert(token: string, id: string, decision: 'approve' | 'dismiss', note: string): Promise<AlertReviewResult> {
  requireDemoStaff(token)
  if (!note.trim()) throw new Error('A review note is required.')
  const state = readState()
  const alert = state.alerts.find((row) => row.id === id)
  if (!alert) throw new Error(`Alert ${id} was not found in the demo.`)
  if (alert.review_status !== 'needs_review') throw new Error('This alert has already been reviewed.')
  const status = decision === 'approve' ? 'approved' : 'dismissed'
  alert.review_status = status
  const caseRef = decision === 'approve' ? `ES-DEMO-${String(1043 + state.cases.length).padStart(4, '0')}` : null
  if (caseRef) {
    const indicators = alert.triggered_indicators.map((item) => item.indicator)
    const assigned_team = indicators.includes('attendance_pct') ? 'Student Advising' : indicators.includes('assignment_completion_pct') ? 'Academic Support' : 'Learning Support'
    state.cases.unshift({ case_ref: caseRef, alert_id: alert.id, assigned_team, priority: alert.severity === 'high' ? 'high' : 'standard', status: 'open', integration_mode: 'local_simulation', latest_outcome: null, created_at: new Date().toISOString(), audit_history: [{ id: state.nextEventId++, action: 'case_created', actor_identity: DEMO_IDENTITY.identity, actor_role: DEMO_IDENTITY.role, details: { alert_id: alert.id, source_decision: 'approved', review_note: note.trim(), integration_mode: 'local_simulation' }, created_at: new Date().toISOString() }] })
  }
  writeState(state)
  return { alert: structuredClone(alert), decision: status, reviewer_identity: DEMO_IDENTITY.identity, reviewer_role: DEMO_IDENTITY.role, review_note: note.trim(), reviewed_at: new Date().toISOString(), case_ref: caseRef }
}
export async function getDemoCases(token: string): Promise<SupportCase[]> {
  requireDemoStaff(token)
  return readState().cases.map((row) => structuredClone({
    case_ref: row.case_ref,
    alert_id: row.alert_id,
    assigned_team: row.assigned_team,
    priority: row.priority,
    status: row.status,
    integration_mode: row.integration_mode,
    latest_outcome: row.latest_outcome,
    created_at: row.created_at,
  }))
}
export async function getDemoCase(token: string, ref: string): Promise<SupportCaseDetail> {
  requireDemoStaff(token)
  const row = readState().cases.find((item) => item.case_ref === ref)
  if (!row) throw new Error(`Case ${ref} was not found in the demo.`)
  return structuredClone(row)
}
const transitions: Record<CaseStatus, CaseStatus[]> = {
  open: ['in_progress', 'closed'],
  in_progress: ['waiting_on_student', 'resolved', 'closed'],
  waiting_on_student: ['in_progress', 'resolved', 'closed'],
  resolved: ['in_progress', 'closed'],
  closed: [],
}
export async function updateDemoCase(token: string, ref: string, status: CaseStatus, note: string, outcome?: string): Promise<SupportCaseDetail> {
  requireDemoStaff(token)
  if (!note.trim()) throw new Error('A follow-up note is required.')
  if ((status === 'resolved' || status === 'closed') && !outcome?.trim()) throw new Error('An outcome is required when resolving or closing a case.')
  const state = readState()
  const row = state.cases.find((item) => item.case_ref === ref)
  if (!row) throw new Error(`Case ${ref} was not found in the demo.`)
  if (!transitions[row.status].includes(status)) throw new Error(`Cannot transition case from ${row.status} to ${status}.`)
  const previous = row.status
  row.status = status
  if (outcome !== undefined) row.latest_outcome = outcome.trim()
  row.audit_history.push({ id: state.nextEventId++, action: 'case_status_updated', actor_identity: DEMO_IDENTITY.identity, actor_role: DEMO_IDENTITY.role, details: { from_status: previous, to_status: status, follow_up_note: note.trim(), outcome: outcome?.trim() || null }, created_at: new Date().toISOString() })
  writeState(state)
  return structuredClone(row)
}
export async function getDemoIntegrationStatus(): Promise<IntegrationStatus> {
  return { mode: 'local_simulation', label: 'Synthetic frontend demo · local case simulation · no ServiceNow instance contacted' }
}
