import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { generateAlerts, getAlerts, getCases, reviewAlert, setApiBaseUrl, verifyStaff } from '../src/api.ts'

const baseUrl = process.env.EARLYSIGNAL_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'
const token = process.env.EARLYSIGNAL_STAFF_TOKEN
let alertByCode = new Map()

before(async () => {
  assert.ok(token, 'Set EARLYSIGNAL_STAFF_TOKEN to a configured backend staff token')
  setApiBaseUrl(baseUrl)
  const identity = await verifyStaff(token)
  assert.equal(identity.role, 'advisor')
  const scan = await generateAlerts(token)
  assert.equal(scan.generated_count, 3)
  alertByCode = new Map((await getAlerts(token)).map((alert) => [alert.student_code, alert]))
})

describe('frontend Axios review workflows against the backend API', () => {
  it('approves a synthetic alert and receives the created support case', async () => {
    const alert = alertByCode.get('SYN-DEMO-ATT')
    assert.ok(alert)
    const review = await reviewAlert(token, alert.id, 'approve', 'Approved for synthetic demo follow-up.')
    assert.equal(review.decision, 'approved')
    assert.ok(review.case_ref)
    const cases = await getCases(token)
    assert.ok(cases.some((item) => item.case_ref === review.case_ref && item.alert_id === alert.id))
  })

  it('dismisses a synthetic alert without creating a support case', async () => {
    const alert = alertByCode.get('SYN-DEMO-ASM')
    assert.ok(alert)
    const review = await reviewAlert(token, alert.id, 'dismiss', 'Dismissed after synthetic demo review.')
    assert.equal(review.decision, 'dismissed')
    assert.equal(review.case_ref, null)
    const cases = await getCases(token)
    assert.ok(!cases.some((item) => item.alert_id === alert.id))
  })
})
