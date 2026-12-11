import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { describeApiError, generateAlerts, reviewAlert } from '../api'
import { Icon } from '../components/Icons'
import type { AlertRecord, StaffIdentity } from '../types'

const indicatorLabels: Record<string, string> = {
  attendance_pct: 'Attendance',
  assignment_completion_pct: 'Assignment completion',
  learning_engagement_pct: 'Learning engagement',
}

export function AlertsPage({
  alerts,
  identity,
  token,
  onChanged,
  onSuccess,
  initialAlertId = null,
}: {
  alerts: AlertRecord[]
  identity: StaffIdentity
  token: string
  onChanged: () => Promise<void>
  onSuccess: (message: string) => void
  initialAlertId?: string | null
}) {
  const [selectedId, setSelectedId] = useState<string | null>(initialAlertId)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [scanBusy, setScanBusy] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | 'needs_review' | 'approved' | 'dismissed'>('all')
  const canReview = identity.role === 'advisor' || identity.role === 'admin'

  const filtered = useMemo(() => filter === 'all' ? alerts : alerts.filter((alert) => alert.review_status === filter), [alerts, filter])
  const selected = filtered.find((alert) => alert.id === selectedId) ?? filtered[0] ?? null

  useEffect(() => {
    if (selected?.id !== selectedId) setSelectedId(selected?.id ?? null)
  }, [selected?.id, selectedId])

  useEffect(() => { setNote(''); setError('') }, [selected?.id])

  async function runScan() {
    setScanBusy(true)
    setError('')
    try {
      const result = await generateAlerts(token)
      await onChanged()
      onSuccess(result.generated_count
        ? `Signal scan added ${result.generated_count} alert${result.generated_count === 1 ? '' : 's'} for staff review.`
        : `Scan complete. No new alerts; ${result.duplicate_count} existing duplicate${result.duplicate_count === 1 ? ' was' : 's were'} skipped.`)
    } catch (problem) { setError(describeApiError(problem)) }
    finally { setScanBusy(false) }
  }

  async function decide(decision: 'approve' | 'dismiss') {
    if (!selected || !note.trim()) return
    setBusy(true)
    setError('')
    try {
      const result = await reviewAlert(token, selected.id, decision, note.trim())
      await onChanged()
      setNote('')
      onSuccess(decision === 'approve'
        ? `Approved for follow-up. Case ${result.case_ref} was created.`
        : 'Alert dismissed. The review decision has been recorded.')
    } catch (problem) { setError(describeApiError(problem)) }
    finally { setBusy(false) }
  }

  function submitReview(event: FormEvent) {
    event.preventDefault()
    void decide('approve')
  }

  return (
    <div className="page-stack">
      <div className="page-heading-row">
        <div><p className="eyebrow">RULE-BASED REVIEW QUEUE</p><h1>Early warning alerts</h1><p className="page-subtitle">Review the engagement changes behind each alert and decide whether follow-up is appropriate.</p></div>
        {canReview && <button className="button button-secondary" onClick={runScan} disabled={scanBusy}><Icon name="refresh" size={16} className={scanBusy ? 'spin' : ''} />{scanBusy ? 'Scanning…' : 'Run signal scan'}</button>}
      </div>
      <div className="notice-bar notice-bar-soft"><span className="notice-icon"><Icon name="shield" size={16} /></span><p>Alerts are review priorities based on transparent percentage-point changes. They do not diagnose or predict student outcomes.</p></div>
      {error && <div className="inline-error" role="alert"><Icon name="close" size={16} />{error}</div>}

      <div className="alert-workspace">
        <section className="panel alert-inbox">
          <div className="inbox-head"><div><h2>Alert inbox</h2><span>{filtered.length} {filtered.length === 1 ? 'record' : 'records'}</span></div><label className="select-wrap"><span className="sr-only">Filter alert status</span><select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">All statuses</option><option value="needs_review">Needs review</option><option value="approved">Approved</option><option value="dismissed">Dismissed</option></select></label></div>
          <div className="inbox-list">
            {filtered.map((alert) => <button key={alert.id} onClick={() => setSelectedId(alert.id)} className={`inbox-item ${selected?.id === alert.id ? 'inbox-item-selected' : ''}`}>
              <div className="inbox-item-top"><span className={`severity-pill ${alert.severity}`}>{alert.severity} priority</span><span className="inbox-date">{formatDate(alert.created_at)}</span></div>
              <strong>{alert.student_code}</strong>
              <span className="inbox-indicators">{alert.triggered_indicators.map((item) => indicatorLabels[item.indicator]).join(' · ')}</span>
              <div className="inbox-item-bottom"><span className={`status-badge status-${alert.review_status.replaceAll('_', '-')}`}><span />{alert.review_status.replaceAll('_', ' ')}</span><span className="muted-small">{alert.triggered_indicators.length} change{alert.triggered_indicators.length === 1 ? '' : 's'}</span></div>
            </button>)}
            {!filtered.length && <div className="empty-state inbox-empty"><span className="empty-icon"><Icon name={filter === 'all' ? 'check' : 'search'} /></span><strong>{filter === 'all' ? 'No alerts yet' : `No ${filter.replaceAll('_', ' ')} alerts`}</strong><p>{filter === 'all' ? 'Run a signal scan to check available student engagement data.' : 'Try viewing a different status filter.'}</p>{filter === 'all' && canReview && <button className="text-button" onClick={runScan}>Run a signal scan <Icon name="arrow" size={15} /></button>}</div>}
          </div>
          <div className="inbox-foot"><span className="live-dot" /> Synthetic demo alerts · saved in this browser</div>
        </section>

        <section className="panel alert-detail-panel" aria-live="polite">
          {selected ? <>
            <div className="alert-detail-top"><div><span className={`severity-pill ${selected.severity}`}>{selected.severity} review priority</span><span className="alert-id">Alert {selected.id.slice(0, 8)}</span></div><span className={`status-badge status-${selected.review_status.replaceAll('_', '-')}`}><span />{selected.review_status.replaceAll('_', ' ')}</span></div>
            <div className="alert-student-heading"><div className="student-avatar student-avatar-large">{selected.student_code.slice(-2)}</div><div><p className="eyebrow">SYNTHETIC STUDENT RECORD</p><h2>{selected.student_code}</h2><span>Student record #{selected.student_id}</span></div></div>
            <div className="detail-divider" />
            <div className="panel-heading"><div><h3>What changed</h3><p>Values and exact percentage-point difference</p></div></div>
            <div className="indicator-list">{selected.triggered_indicators.map((item) => <div className="indicator-row" key={item.indicator}>
              <span className="indicator-symbol"><Icon name="pulse" size={17} /></span>
              <span className="indicator-copy"><strong>{indicatorLabels[item.indicator]}</strong><small>Previous <b>{item.previous_value.toFixed(1)}%</b><span> → </span>Current <b>{item.current_value.toFixed(1)}%</b></small></span>
              <span className="delta-chip">{item.change_pp.toFixed(1)} pts</span>
            </div>)}</div>
            <div className="explanation-box"><span className="explanation-title"><Icon name="spark" size={15} /> Alert explanation</span><p>{selected.explanation}</p></div>
            <div className="alert-created"><Icon name="calendar" size={14} /> Created {formatDate(selected.created_at)}</div>
            {selected.review_status === 'needs_review' ? canReview ? <form className="review-form" onSubmit={submitReview}>
              <label htmlFor="review-note">Staff review note <span>Required</span></label>
              <textarea id="review-note" rows={3} maxLength={2000} placeholder="Record the context considered and next step…" value={note} onChange={(event) => setNote(event.target.value)} />
              <div className="review-form-bottom"><span>Confidential note · up to 2,000 characters</span><span>{note.length}/2000</span></div>
              <div className="review-actions"><button type="button" className="button button-danger-outline" onClick={() => void decide('dismiss')} disabled={busy || !note.trim()}><Icon name="close" size={16} />{busy ? 'Saving…' : 'Dismiss alert'}</button><button type="submit" className="button button-primary" disabled={busy || !note.trim()}><Icon name="check" size={16} />{busy ? 'Saving…' : 'Approve for follow-up'}</button></div>
            </form> : <div className="role-note"><Icon name="shield" size={16} /> Your support role can view this alert. Advisor or admin approval is required for review decisions.</div> : <div className="review-complete"><Icon name={selected.review_status === 'approved' ? 'check' : 'close'} size={16} /> This alert has been {selected.review_status}. The review record is retained for audit.</div>}
          </> : <div className="empty-detail"><span className="empty-icon"><Icon name="pulse" /></span><h2>Select an alert</h2><p>Choose an item from the inbox to inspect the exact engagement changes and available staff actions.</p></div>}
        </section>
      </div>
    </div>
  )
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}
