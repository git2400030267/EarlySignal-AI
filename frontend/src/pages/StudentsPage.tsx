import { useEffect, useMemo, useState } from 'react'
import { describeApiError, getStudent } from '../api'
import { EngagementChart } from '../components/EngagementChart'
import { Icon } from '../components/Icons'
import type { EngagementValues, Student, StudentDetail } from '../types'

const metrics: { key: keyof EngagementValues; label: string }[] = [
  { key: 'attendance_pct', label: 'Attendance' },
  { key: 'assignment_completion_pct', label: 'Assignment completion' },
  { key: 'learning_engagement_pct', label: 'Learning engagement' },
]

export function StudentsPage({ students }: { students: Student[] }) {
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(students[0]?.id ?? null)
  const [detail, setDetail] = useState<StudentDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!selectedId) return
    let active = true
    setLoading(true)
    setError('')
    getStudent(selectedId).then((result) => {
      if (active) setDetail(result)
    }).catch((problem: unknown) => {
      if (active) setError(describeApiError(problem))
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [selectedId])

  const filtered = useMemo(() => {
    const needle = query.toLocaleLowerCase()
    return students.filter((student) =>
      `${student.display_name} ${student.student_code} ${student.program}`.toLocaleLowerCase().includes(needle),
    )
  }, [students, query])

  return (
    <div className="page-stack">
      <div className="page-heading-row">
        <div><p className="eyebrow">STUDENT DIRECTORY</p><h1>Student engagement</h1><p className="page-subtitle">Review synthetic engagement values across the previous and current periods.</p></div>
        <div className="record-count"><strong>{students.length}</strong><span>synthetic records</span></div>
      </div>
      <div className="student-layout">
        <section className="panel student-table-panel">
          <div className="table-toolbar"><div><h2>Monitored students</h2><p>Choose a record to compare engagement values</p></div><label className="search-box"><Icon name="search" size={16} /><input aria-label="Search students" placeholder="Search students" value={query} onChange={(event) => setQuery(event.target.value)} /></label></div>
          <div className="table-scroll"><table className="data-table student-table"><thead><tr><th>Student</th><th>Program</th><th>Attendance</th><th>Assignments</th><th>Engagement</th><th aria-label="View details" /></tr></thead><tbody>
            {filtered.map((student) => <tr key={student.id} className={selectedId === student.id ? 'selected-row' : ''} onClick={() => setSelectedId(student.id)} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedId(student.id) }}>
              <td><div className="student-cell"><span className="student-avatar">{student.display_name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span><strong>{student.display_name}</strong><small>{student.student_code} <span>·</span> Year {student.year_of_study}</small></span></div></td>
              <td className="program-cell">{student.program}</td>
              <td>{student.current_engagement.attendance_pct.toFixed(0)}%</td>
              <td>{student.current_engagement.assignment_completion_pct.toFixed(0)}%</td>
              <td>{student.current_engagement.learning_engagement_pct.toFixed(0)}%</td>
              <td><Icon name="chevron" size={15} className="muted-icon" /></td>
            </tr>)}
          </tbody></table>
          {!filtered.length && <div className="empty-state"><span className="empty-icon"><Icon name="search" /></span><strong>No students match</strong><p>Try another name, code, or program.</p></div>}
          </div>
        </section>

        <aside className="panel student-detail-panel">
          {loading && <div className="detail-loading"><span className="spinner spinner-dark" /> Loading engagement details…</div>}
          {error && <div className="inline-error" role="alert">{error}</div>}
          {!loading && detail && <>
            <div className="detail-student-header"><span className="student-avatar student-avatar-large">{detail.display_name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><div><h2>{detail.display_name}</h2><p>{detail.student_code} <span>·</span> Year {detail.year_of_study}</p></div></div>
            <p className="detail-program"><Icon name="book" size={15} /> {detail.program}</p>
            <div className="detail-divider" />
            <div className="panel-heading chart-detail-heading"><div><h3>Engagement trend</h3><p>Previous vs current period</p></div></div>
            <EngagementChart previous={detail.previous_engagement} current={detail.current_engagement} />
            <div className="metric-change-list">{metrics.map((metric) => {
              const previous = detail.previous_engagement[metric.key]
              const current = detail.current_engagement[metric.key]
              const change = current - previous
              return <div className="metric-change-row" key={metric.key}><span>{metric.label}</span><strong>{current.toFixed(0)}%</strong><span className={`change-value ${change < 0 ? 'change-negative' : 'change-positive'}`}>{change > 0 ? '+' : ''}{change.toFixed(0)} pts</span></div>
            })}</div>
            <div className="synthetic-note"><Icon name="shield" size={15} /> Synthetic record · for staff review only</div>
          </>}
          {!loading && !detail && !error && <div className="empty-state"><strong>Select a student</strong><p>Engagement details will appear here.</p></div>}
        </aside>
      </div>
    </div>
  )
}
