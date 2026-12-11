import { useMemo, useState } from 'react'
import { describeApiError, generateAlerts } from '../api'
import { canRunEarlyWarningScan, filterAttentionAlerts, summarizeAttention } from '../dashboardMetrics'
import { EngagementChart } from '../components/EngagementChart'
import { Icon } from '../components/Icons'
import type { AlertRecord, EngagementValues, IntegrationStatus, StaffIdentity, Student, SupportCase } from '../types'

const average = (rows: Student[], period: 'previous_engagement' | 'current_engagement') => {
  if (!rows.length) return 0
  const total = rows.reduce((sum, student) => {
    const values = Object.values(student[period])
    return sum + values.reduce((partial, value) => partial + value, 0) / values.length
  }, 0)
  return total / rows.length
}

function StatCard({ label, value, detail, icon, tone }: { label: string; value: string | number; detail: string; icon: 'users' | 'pulse' | 'bell' | 'briefcase' | 'check'; tone: string }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}><Icon name={icon} size={19} /></div>
      <div className="stat-body"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
      <span className="stat-indicator" aria-hidden="true">↗</span>
    </article>
  )
}

export function DashboardPage({
  students,
  alerts,
  cases,
  identity,
  integration,
  onGoAlerts,
  onGoCases,
  onOpenAlert,
  token,
  onRefresh,
  onSuccess,
}: {
  students: Student[]
  alerts: AlertRecord[]
  cases: SupportCase[]
  identity: StaffIdentity
  integration: IntegrationStatus | null
  onGoAlerts: () => void
  onGoCases: () => void
  onOpenAlert: (alertId: string) => void
  token: string
  onRefresh: () => Promise<void>
  onSuccess: (message: string) => void
}) {
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'moderate'>('all')
  const [programFilter, setProgramFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'needs_review' | 'approved' | 'dismissed'>('needs_review')
  const [search, setSearch] = useState('')
  const [scanBusy, setScanBusy] = useState(false)
  const [scanError, setScanError] = useState('')
  const canScan = canRunEarlyWarningScan(identity.role)
  const currentAverage = useMemo(() => average(students, 'current_engagement'), [students])
  const previousAverage = useMemo(() => average(students, 'previous_engagement'), [students])
  const needsReview = useMemo(() => alerts.filter((alert) => alert.review_status === 'needs_review'), [alerts])
  const attentionSummary = useMemo(() => summarizeAttention(students, alerts), [students, alerts])
  const openCases = cases.filter((item) => !['resolved', 'closed'].includes(item.status))
  const firstStudent = students[0]
  const studentById = useMemo(() => new Map(students.map((student) => [student.id, student])), [students])
  const programs = useMemo(() => [...new Set(students.map((student) => student.program))].sort(), [students])
  const attentionRows = useMemo(() => filterAttentionAlerts(alerts, students, {
    priority: priorityFilter,
    program: programFilter,
    reviewStatus: statusFilter,
    search,
  }), [alerts, students, statusFilter, priorityFilter, programFilter, search])

  async function runScan() {
    setScanBusy(true)
    setScanError('')
    try {
      const result = await generateAlerts(token)
      await onRefresh()
      onSuccess(result.generated_count > 0
        ? `Scan generated ${result.generated_count} new alert${result.generated_count === 1 ? '' : 's'} for staff review.`
        : `Scan complete: no new alerts; ${result.duplicate_count} duplicate${result.duplicate_count === 1 ? '' : 's'} skipped.`)
    } catch (problem) { setScanError(describeApiError(problem)) }
    finally { setScanBusy(false) }
  }

  return (
    <div className="page-stack">
      <div className="welcome-row">
        <div>
          <p className="eyebrow">{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()).toUpperCase()} <span className="dot-separator">·</span> STAFF WORKSPACE</p>
          <h1>See the signals.<br /><span>Support students sooner.</span></h1>
          <p className="page-subtitle">An intelligent university support platform that identifies engagement changes, helps staff prioritize attention, and enables timely human-led support.</p>
        </div>
        <div className="live-chip"><span className="live-dot" /> Live API data</div>
      </div>

      <div className="notice-bar">
        <span className="notice-icon"><Icon name="shield" size={16} /></span>
        <p><strong>Human-led support, always.</strong> Alerts highlight engagement changes for confidential staff review. They are not diagnoses or predictions.</p>
      </div>

      <section className="stat-grid attention-stats" aria-label="Students needing attention summary">
        <StatCard label="Students monitored" value={attentionSummary.studentsMonitored} detail="Synthetic records from the API" icon="users" tone="blue" />
        <StatCard label="Students flagged for review" value={attentionSummary.studentsFlagged} detail="Awaiting a staff decision" icon="pulse" tone="amber" />
        <StatCard label="High-priority alerts" value={attentionSummary.highPriorityAlerts} detail="Threshold-based review priority" icon="bell" tone="red" />
        <StatCard label="Moderate-priority alerts" value={attentionSummary.moderatePriorityAlerts} detail="Threshold-based review priority" icon="pulse" tone="violet" />
        <StatCard label="Students with no current alerts" value={attentionSummary.studentsWithoutCurrentAlerts} detail="No pending review alert" icon="check" tone="green" />
      </section>

      <section className="panel attention-panel">
        <div className="attention-heading">
          <div><p className="eyebrow">ENGAGEMENT CHANGES FOR HUMAN REVIEW</p><h2>Students Needing Attention</h2><p className="page-subtitle">Students with alerts generated by the configured backend rules. Each alert includes the exact changes that triggered it.</p></div>
          {canScan ? <button className="button button-primary" onClick={runScan} disabled={scanBusy}><Icon name="refresh" size={16} className={scanBusy ? 'spin' : ''} />{scanBusy ? 'Running scan…' : 'Run Early Warning Scan'}</button> : <span className="role-note scan-role-note"><Icon name="shield" size={15} /> Advisor or admin access is required to run a scan.</span>}
        </div>
        {scanError && <div className="inline-error scan-error" role="alert">{scanError}</div>}
        <div className="attention-filter-row">
          <label className="search-box attention-search"><Icon name="search" size={16} /><input aria-label="Search by student ID or name" placeholder="Search ID or student name" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          <label className="filter-select"><span>Priority</span><select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value as typeof priorityFilter)}><option value="all">All priorities</option><option value="high">High</option><option value="moderate">Moderate</option></select></label>
          <label className="filter-select"><span>Program</span><select value={programFilter} onChange={(event) => setProgramFilter(event.target.value)}><option value="all">All programs</option>{programs.map((program) => <option key={program} value={program}>{program}</option>)}</select></label>
          <label className="filter-select"><span>Review status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}><option value="all">All statuses</option><option value="needs_review">Needs review</option><option value="approved">Approved</option><option value="dismissed">Dismissed</option></select></label>
        </div>
        <div className="table-scroll attention-table-scroll"><table className="data-table attention-table"><thead><tr><th>Synthetic student</th><th>Program</th><th>Priority</th><th>Triggered indicators · previous → current</th><th>Why this alert</th><th>Review status</th><th /></tr></thead><tbody>
          {attentionRows.map((alert) => {
            const student = studentById.get(alert.student_id)
            return <tr key={alert.id}>
              <td><div className="student-cell"><span className="student-avatar">{alert.student_code.slice(-2)}</span><span><strong>{student?.display_name ?? alert.student_code}</strong><small>{alert.student_code} · ID {alert.student_id}</small></span></div></td>
              <td className="program-cell">{student?.program ?? 'Not available'}</td>
              <td><span className={`severity-pill ${alert.severity}`}>{alert.severity}</span></td>
              <td><div className="attention-indicators">{alert.triggered_indicators.map((indicator) => <span key={indicator.indicator}><b>{metricLabel(indicator.indicator)}</b> {indicator.previous_value.toFixed(1)}% → {indicator.current_value.toFixed(1)}% <em>{indicator.change_pp.toFixed(1)} pp</em></span>)}</div></td>
              <td><p className="attention-explanation" title={alert.explanation}>{alert.explanation}</p></td>
              <td><StatusBadge status={alert.review_status} /></td>
              <td><button className="text-button detail-action" onClick={() => onOpenAlert(alert.id)}>View details <Icon name="arrow" size={14} /></button></td>
            </tr>
          })}
        </tbody></table>
        {!attentionRows.length && <div className="empty-state attention-empty"><span className="empty-icon"><Icon name={alerts.length ? 'search' : 'check'} /></span><strong>{alerts.length ? 'No alerts match these filters' : 'No current alerts'}</strong><p>{alerts.length ? 'Change or clear a filter to see more alerts.' : 'Run a scan to evaluate current engagement data. The engine will create alerts only when its configured thresholds are met.'}</p>{!alerts.length && canScan && <button className="button button-secondary" onClick={runScan} disabled={scanBusy}><Icon name="refresh" size={15} />{scanBusy ? 'Scanning…' : 'Run Early Warning Scan'}</button>}</div>}
        </div>
        <div className="attention-foot"><span>{attentionRows.length} alert{attentionRows.length === 1 ? '' : 's'} shown</span><span>High priority sorted first · names/programs joined from the student API</span></div>
      </section>

      <section className="dashboard-grid">
        <article className="panel trend-panel">
          <div className="panel-heading">
            <div><h2>Engagement overview</h2><p>Current average {currentAverage.toFixed(1)}% <span className="dot-separator">·</span> {(currentAverage - previousAverage >= 0 ? '+' : '') + (currentAverage - previousAverage).toFixed(1)} pts from previous period</p></div>
            <span className="period-label"><Icon name="calendar" size={14} /> Two periods</span>
          </div>
          {firstStudent ? (
            <EngagementChart
              previous={{
                attendance_pct: averageMetric(students, 'previous_engagement', 'attendance_pct'),
                assignment_completion_pct: averageMetric(students, 'previous_engagement', 'assignment_completion_pct'),
                learning_engagement_pct: averageMetric(students, 'previous_engagement', 'learning_engagement_pct'),
              }}
              current={{
                attendance_pct: averageMetric(students, 'current_engagement', 'attendance_pct'),
                assignment_completion_pct: averageMetric(students, 'current_engagement', 'assignment_completion_pct'),
                learning_engagement_pct: averageMetric(students, 'current_engagement', 'learning_engagement_pct'),
              }}
            />
          ) : <div className="empty-chart">Student records will appear here when the API returns data.</div>}
          <div className="chart-footnote"><span className="mini-avatar">i</span> Aggregate percentages across synthetic student records</div>
        </article>

        <article className="panel alert-summary-panel">
          <div className="panel-heading">
            <div><h2>Review queue</h2><p>Alerts awaiting a staff decision</p></div>
            <button className="text-button" onClick={onGoAlerts}>View all <Icon name="chevron" size={15} /></button>
          </div>
          {needsReview.length ? (
            <div className="review-list">
              {needsReview.slice(0, 4).map((alert) => (
                <button className="review-row" key={alert.id} onClick={onGoAlerts}>
                  <span className={`severity-dot ${alert.severity}`} />
                  <span className="review-copy"><strong>{alert.student_code}</strong><small>{alert.triggered_indicators.length} indicator{alert.triggered_indicators.length === 1 ? '' : 's'} changed</small></span>
                  <span className={`severity-pill ${alert.severity}`}>{alert.severity}</span>
                  <Icon name="chevron" size={15} className="muted-icon" />
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-state compact"><span className="empty-icon"><Icon name="check" /></span><strong>All caught up</strong><p>No alerts currently require review.</p></div>
          )}
          <div className="queue-footer"><span>Current alert source</span><span className="source-label">Rule-based API</span></div>
        </article>
      </section>

      <section className="bottom-grid">
        <article className="panel case-summary-panel">
          <div className="panel-heading">
            <div><h2>Follow-up cases</h2><p>Human-led support · {openCases.length} active</p></div>
            <button className="text-button" onClick={onGoCases}>Manage cases <Icon name="chevron" size={15} /></button>
          </div>
          {cases.length ? (
            <div className="case-mini-list">
              {cases.slice(0, 3).map((item) => <div className="case-mini-row" key={item.case_ref}><span className="case-symbol"><Icon name="briefcase" size={15} /></span><span><strong>{item.case_ref}</strong><small>{item.assigned_team}</small></span><StatusBadge status={item.status} /></div>)}
            </div>
          ) : <div className="empty-line">Approved alerts will create a case for a support team.</div>}
        </article>
        <article className="integration-card">
          <div className="integration-orb"><Icon name="spark" size={20} /></div>
          <div className="integration-content"><span className="eyebrow">CASE MANAGEMENT</span><h2>{integration?.mode === 'servicenow' ? 'ServiceNow connected' : 'Local simulation active'}</h2><p>{integration?.label ?? 'Checking the configured case provider…'}</p></div>
          <span className="integration-tag">{integration?.mode === 'servicenow' ? 'CONNECTED' : 'DEMO MODE'}</span>
        </article>
      </section>

      <footer className="page-footer"><span>EarlySignal AI <span className="dot-separator">·</span> Staff support workspace</span><span>Data is synthetic and for demonstration only</span></footer>
    </div>
  )
}

function averageMetric(rows: Student[], period: 'previous_engagement' | 'current_engagement', metric: keyof Student['current_engagement']) {
  return rows.length ? rows.reduce((sum, student) => sum + student[period][metric], 0) / rows.length : 0
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`status-badge status-${status.replaceAll('_', '-')}`}><span />{status.replaceAll('_', ' ')}</span>
}

function metricLabel(metric: keyof EngagementValues) {
  if (metric === 'attendance_pct') return 'Attendance'
  if (metric === 'assignment_completion_pct') return 'Assignments'
  return 'Learning engagement'
}
