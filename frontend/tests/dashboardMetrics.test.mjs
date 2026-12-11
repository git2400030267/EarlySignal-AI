import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { filterAttentionAlerts, summarizeAttention } from '../src/dashboardMetrics.ts'

const baseUrl = process.env.EARLYSIGNAL_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'
const token = process.env.EARLYSIGNAL_STAFF_TOKEN
let students = []
let alerts = []

before(async () => {
  assert.ok(token, 'Set EARLYSIGNAL_STAFF_TOKEN to a configured backend staff token')
  const scanResponse = await fetch(`${baseUrl}/alerts/generate`, {
    method: 'POST',
    headers: { 'X-Staff-Token': token, 'Content-Type': 'application/json' },
    body: '{}',
  })
  assert.equal(scanResponse.status, 200)
  const [studentResponse, alertResponse] = await Promise.all([
    fetch(`${baseUrl}/students`),
    fetch(`${baseUrl}/alerts`, { headers: { 'X-Staff-Token': token } }),
  ])
  assert.equal(studentResponse.status, 200)
  assert.equal(alertResponse.status, 200)
  students = await studentResponse.json()
  alerts = await alertResponse.json()
})

describe('dashboard calculations against the live synthetic API', () => {
  it('matches monitored, pending, priority, and no-alert counts to API rows', () => {
    const summary = summarizeAttention(students, alerts)
    const pending = alerts.filter((alert) => alert.review_status === 'needs_review')
    const flaggedIds = new Set(pending.map((alert) => alert.student_id))

    assert.equal(summary.studentsMonitored, students.length)
    assert.equal(summary.studentsFlagged, flaggedIds.size)
    assert.equal(summary.highPriorityAlerts, pending.filter((alert) => alert.severity === 'high').length)
    assert.equal(summary.moderatePriorityAlerts, pending.filter((alert) => alert.severity === 'moderate').length)
    assert.equal(summary.studentsWithoutCurrentAlerts, students.length - flaggedIds.size)
  })

  it('sorts high-priority alerts before moderate alerts', () => {
    const rows = filterAttentionAlerts(alerts, students, {
      priority: 'all', program: 'all', reviewStatus: 'all', search: '',
    })
    const firstModerate = rows.findIndex((row) => row.severity === 'moderate')
    const lastHigh = rows.map((row) => row.severity).lastIndexOf('high')
    assert.ok(rows.length > 0, 'Demo alert scenarios should be present after the scan')
    assert.ok(firstModerate === -1 || lastHigh < firstModerate)
  })

  it('filters by priority, program, review status, and student search', () => {
    const allAlerts = filterAttentionAlerts(alerts, students, {
      priority: 'all', program: 'all', reviewStatus: 'all', search: '',
    })
    const highOnly = filterAttentionAlerts(alerts, students, {
      priority: 'high', program: 'all', reviewStatus: 'all', search: '',
    })
    assert.ok(highOnly.length > 0)
    assert.ok(highOnly.every((alert) => alert.severity === 'high'))

    const sample = allAlerts[0]
    assert.ok(sample)
    const sampleStudent = students.find((student) => student.id === sample.student_id)
    assert.ok(sampleStudent)

    const byProgram = filterAttentionAlerts(alerts, students, {
      priority: 'all', program: sampleStudent.program, reviewStatus: 'all', search: '',
    })
    assert.ok(byProgram.length > 0)
    assert.ok(byProgram.every((alert) => students.find((student) => student.id === alert.student_id)?.program === sampleStudent.program))

    const byName = filterAttentionAlerts(alerts, students, {
      priority: 'all', program: 'all', reviewStatus: 'all', search: sampleStudent.display_name,
    })
    assert.ok(byName.some((alert) => alert.id === sample.id))

    const byCode = filterAttentionAlerts(alerts, students, {
      priority: 'all', program: 'all', reviewStatus: 'all', search: sample.student_code,
    })
    assert.ok(byCode.some((alert) => alert.id === sample.id))

    const byStatus = filterAttentionAlerts(alerts, students, {
      priority: 'all', program: 'all', reviewStatus: sample.review_status, search: '',
    })
    assert.ok(byStatus.every((alert) => alert.review_status === sample.review_status))
  })

  it('keeps the no-alert empty state data-safe', () => {
    assert.deepEqual(filterAttentionAlerts([], students, {
      priority: 'all', program: 'all', reviewStatus: 'needs_review', search: '',
    }), [])
    const summary = summarizeAttention(students, [])
    assert.equal(summary.studentsFlagged, 0)
    assert.equal(summary.highPriorityAlerts, 0)
    assert.equal(summary.moderatePriorityAlerts, 0)
    assert.equal(summary.studentsWithoutCurrentAlerts, students.length)
  })
})
