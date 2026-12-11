import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import {
  generateDemoAlerts, getDemoAlerts, getDemoCases, getDemoCase, getDemoStudent,
  getDemoStudents, reviewDemoAlert, updateDemoCase,
} from '../src/demoStore.ts'

const values = new Map()
globalThis.localStorage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: (key) => values.delete(key),
}

beforeEach(() => values.clear())

describe('frontend synthetic demo workflows', () => {
  it('provides student engagement data and details locally', async () => {
    const rows = await getDemoStudents()
    assert.ok(rows.length >= 6)
    assert.ok(rows.every((row) => row.student_code.startsWith('SYN-DEMO-')))
    const detail = await getDemoStudent(rows[0].id)
    assert.equal(detail.engagement_history.length, 2)
    assert.notDeepEqual(detail.previous_engagement, detail.current_engagement)
  })

  it('loads alerts and supports an idempotent local scan', async () => {
    const alerts = await getDemoAlerts('demo-session')
    assert.ok(alerts.some((alert) => alert.review_status === 'needs_review'))
    const scan = await generateDemoAlerts('demo-session')
    assert.equal(scan.generated_count, 0)
    assert.equal(scan.duplicate_count, alerts.filter((alert) => alert.review_status === 'needs_review').length)
  })

  it('approves an alert into a case and dismisses another without a case', async () => {
    const before = await getDemoCases('demo-session')
    const approved = await reviewDemoAlert('demo-session', 'demo-alert-001', 'approve', 'Reviewed synthetic example.')
    assert.equal(approved.decision, 'approved')
    assert.ok(approved.case_ref)
    assert.equal((await getDemoCases('demo-session')).length, before.length + 1)

    const dismissed = await reviewDemoAlert('demo-session', 'demo-alert-002', 'dismiss', 'No follow-up in this synthetic scenario.')
    assert.equal(dismissed.decision, 'dismissed')
    assert.equal(dismissed.case_ref, null)
    assert.equal((await getDemoCases('demo-session')).length, before.length + 1)
  })

  it('updates case status, stores outcomes and appends audit history', async () => {
    const initial = (await getDemoCases('demo-session'))[0]
    const detail = await getDemoCase('demo-session', initial.case_ref)
    const resolved = await updateDemoCase('demo-session', initial.case_ref, 'resolved', 'Follow-up completed with the student.', 'Connected them with tutoring support.')
    assert.equal(resolved.status, 'resolved')
    assert.equal(resolved.latest_outcome, 'Connected them with tutoring support.')
    assert.equal(resolved.audit_history.length, detail.audit_history.length + 1)
    await assert.rejects(() => updateDemoCase('demo-session', initial.case_ref, 'closed', 'Close it.'), /outcome is required/)
  })
})
