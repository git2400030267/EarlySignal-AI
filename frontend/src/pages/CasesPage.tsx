import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { describeApiError, getCase, updateCase } from '../api'
import { Icon } from '../components/Icons'
import { formatDate } from './AlertsPage'
import { StatusBadge } from './DashboardPage'
import type { CaseStatus, StaffIdentity, SupportCase, SupportCaseDetail } from '../types'

const transitions: Record<CaseStatus, CaseStatus[]> = {
  open: ['in_progress', 'closed'],
  in_progress: ['waiting_on_student', 'resolved', 'closed'],
  waiting_on_student: ['in_progress', 'resolved', 'closed'],
  resolved: ['in_progress', 'closed'],
  closed: [],
}

export function CasesPage({
  cases,
  identity,
  token,
  onChanged,
  onSuccess,
}: {
  cases: SupportCase[]
  identity: StaffIdentity
  token: string
  onChanged: () => Promise<void>
  onSuccess: (message: string) => void
}) {
  const [selectedRef, setSelectedRef] = useState<string | null>(null)
  const [detail, setDetail] = useState<SupportCaseDetail | null>(null)
  const [nextStatus, setNextStatus] = useState<CaseStatus | ''>('')
  const [note, setNote] = useState('')
  const [outcome, setOutcome] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const canUpdate = identity.role === 'support_staff' || identity.role === 'admin'
  const selected = useMemo(() => cases.find((item) => item.case_ref === selectedRef) ?? cases[0] ?? null, [cases, selectedRef])

  useEffect(() => {
    if (selected?.case_ref !== selectedRef) setSelectedRef(selected?.case_ref ?? null)
  }, [selected?.case_ref, selectedRef])

  useEffect(() => {
    if (!selected) { setDetail(null); return }
    let active = true
    setLoading(true)
    setError('')
    getCase(token, selected.case_ref).then((result) => {
      if (active) {
        setDetail(result)
        setNextStatus(transitions[result.status][0] ?? '')
      }
    }).catch((problem: unknown) => { if (active) setError(describeApiError(problem)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [selected?.case_ref, token])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!detail || !nextStatus || !note.trim()) return
    setSaving(true)
    setError('')
    try {
      const result = await updateCase(token, detail.case_ref, nextStatus, note.trim(), outcome.trim() || undefined)
      setDetail(result)
      setNote('')
      setOutcome('')
      setNextStatus(transitions[result.status][0] ?? '')
      await onChanged()
      onSuccess(`Case ${result.case_ref} updated to ${result.status.replaceAll('_', ' ')}.`)
    } catch (problem) { setError(describeApiError(problem)) }
    finally { setSaving(false) }
  }

  return (
    <div className="page-stack">
      <div className="page-heading-row"><div><p className="eyebrow">HUMAN-LED FOLLOW-UP</p><h1>Support case management</h1><p className="page-subtitle">Coordinate follow-up, document outcomes, and keep a clear audit history.</p></div><div className="record-count"><strong>{cases.length}</strong><span>support cases</span></div></div>
      <div className="simulation-banner"><span className="integration-orb small-orb"><Icon name="briefcase" size={17} /></span><div><strong>Synthetic frontend case simulation</strong><p>Demo cases and updates are saved in this browser. No backend or external ServiceNow instance is contacted.</p></div><span className="integration-tag">SYNTHETIC DEMO</span></div>
      {error && <div className="inline-error" role="alert"><Icon name="close" size={16} />{error}</div>}

      <div className="case-workspace">
        <section className="panel case-list-panel">
          <div className="inbox-head"><div><h2>All cases</h2><span>Approved alerts only</span></div><span className="case-total">{cases.length}</span></div>
          <div className="case-list">{cases.map((item) => <button className={`case-list-item ${selected?.case_ref === item.case_ref ? 'case-list-item-selected' : ''}`} key={item.case_ref} onClick={() => setSelectedRef(item.case_ref)}>
            <span className="case-list-symbol"><Icon name="briefcase" size={17} /></span><span className="case-list-copy"><strong>{item.case_ref}</strong><small>{item.assigned_team}</small><span className="case-list-meta"><span className={`priority-text ${item.priority}`}>{item.priority} priority</span><span>·</span><span>{formatDate(item.created_at)}</span></span></span><StatusBadge status={item.status} />
          </button>)}
          {!cases.length && <div className="empty-state case-empty"><span className="empty-icon"><Icon name="briefcase" /></span><strong>No support cases yet</strong><p>Approving an alert creates a case and assigns a university support team.</p></div>}
          </div>
        </section>

        <section className="panel case-detail-panel">
          {!selected && <div className="empty-detail"><span className="empty-icon"><Icon name="briefcase" /></span><h2>Cases start with staff approval</h2><p>When staff approve an alert for follow-up, a case appears here for a support team to manage.</p></div>}
          {selected && loading && <div className="detail-loading"><span className="spinner spinner-dark" /> Loading case and audit history…</div>}
          {selected && detail && !loading && <>
            <div className="case-detail-heading"><div><p className="eyebrow">SUPPORT CASE</p><h2>{detail.case_ref}</h2><span>Created {formatDate(detail.created_at)}</span></div><StatusBadge status={detail.status} /></div>
            <div className="case-facts"><div><span>Assigned team</span><strong>{detail.assigned_team}</strong></div><div><span>Priority</span><strong className={`priority-text ${detail.priority}`}>{detail.priority}</strong></div><div><span>Source alert</span><strong className="mono-text">{detail.alert_id.slice(0, 12)}…</strong></div><div><span>Case provider</span><strong className="provider-value"><i /> Local simulation</strong></div></div>
            {detail.latest_outcome && <div className="outcome-card"><span>Latest outcome</span><p>{detail.latest_outcome}</p></div>}

            {canUpdate && transitions[detail.status].length > 0 ? <form className="case-update-form" onSubmit={submit}>
              <div className="panel-heading"><div><h3>Record follow-up</h3><p>Each update is added to the audit history.</p></div></div>
              <label htmlFor="case-status">New status</label><select id="case-status" value={nextStatus} onChange={(event) => setNextStatus(event.target.value as CaseStatus)}>{transitions[detail.status].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select>
              <label htmlFor="case-note">Follow-up note <span>Required</span></label><textarea id="case-note" rows={3} maxLength={2000} placeholder="Document the follow-up activity…" value={note} onChange={(event) => setNote(event.target.value)} />
              {(nextStatus === 'resolved' || nextStatus === 'closed') && <><label htmlFor="case-outcome">Outcome <span>Required</span></label><textarea id="case-outcome" rows={2} maxLength={2000} placeholder="Record the outcome of this follow-up…" value={outcome} onChange={(event) => setOutcome(event.target.value)} /></>}
              <div className="case-form-actions"><span>Updates are attributed to {identity.identity}.</span><button className="button button-primary" disabled={saving || !note.trim() || !nextStatus || ((nextStatus === 'resolved' || nextStatus === 'closed') && !outcome.trim())}>{saving ? 'Saving…' : 'Save follow-up'} <Icon name="arrow" size={15} /></button></div>
            </form> : <div className="role-note"><Icon name="shield" size={16} />{detail.status === 'closed' ? 'This case is closed. Its history remains available for audit.' : 'Your advisor role can view cases. Support staff or admins can record follow-up updates.'}</div>}

            <div className="audit-section"><div className="panel-heading"><div><h3>Activity history</h3><p>{detail.audit_history.length} recorded action{detail.audit_history.length === 1 ? '' : 's'}</p></div></div>
              {detail.audit_history.length ? <div className="audit-timeline">{detail.audit_history.map((event) => <article className="audit-item" key={event.id}><span className="audit-marker"><Icon name={event.action === 'case_created' ? 'spark' : 'check'} size={13} /></span><div className="audit-copy"><div className="audit-title-row"><strong>{event.action === 'case_created' ? 'Case created' : 'Status updated'}</strong><time>{formatDate(event.created_at)}</time></div><p>{event.actor_identity} <span>·</span> {event.actor_role.replaceAll('_', ' ')}</p>{typeof event.details.follow_up_note === 'string' && <blockquote>{event.details.follow_up_note}</blockquote>}{typeof event.details.outcome === 'string' && <div className="audit-outcome"><b>Outcome:</b> {event.details.outcome}</div>}</div></article>)}</div> : <p className="empty-line">No case activity has been recorded.</p>}
            </div>
          </>}
        </section>
      </div>
    </div>
  )
}
