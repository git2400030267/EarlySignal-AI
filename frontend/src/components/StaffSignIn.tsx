import { useState, type FormEvent } from 'react'
import { describeApiError, isDemoMode, verifyStaff } from '../api'
import type { StaffIdentity } from '../types'
import { Icon } from './Icons'

export function StaffSignIn({ onSignedIn }: { onSignedIn: (token: string, identity: StaffIdentity) => void }) {
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const identity = await verifyStaff(token.trim())
      onSignedIn(token.trim(), identity)
    } catch (problem: unknown) {
      setError(describeApiError(problem))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-screen">
      <div className="auth-stage">
      <section className="auth-story">
        <div className="auth-brand"><div className="brand-mark brand-mark-large"><Icon name="pulse" size={26} /></div><strong>EarlySignal <span>AI</span></strong></div>
        <div className="auth-eyebrow">UNIVERSITY SUPPORT INTELLIGENCE</div>
        <h1>See the signals.<br /><span>Support students sooner.</span></h1>
        <p className="auth-copy">An intelligent university support platform that identifies engagement changes, helps staff prioritize attention, and enables timely human-led support.</p>
        <div className="auth-principles"><span><Icon name="shield" size={17} /> Human-led decisions</span><span><Icon name="pulse" size={17} /> Explainable signals</span><span><Icon name="users" size={17} /> Synthetic data</span></div>
        <div className="auth-orbit" aria-hidden="true"><span className="orbit-core"><Icon name="spark" size={29} /></span><i /><i /><i /></div>
      </section>
      <div className="auth-card">
        <div className="auth-eyebrow">STAFF WORKSPACE</div>
        <h2>Welcome back</h2>
        <p className="auth-copy">{isDemoMode ? 'Explore the interactive workspace with synthetic demo data.' : 'Sign in with your assigned staff access token.'}</p>
        {isDemoMode ? <button className="button button-primary auth-submit" onClick={async () => onSignedIn('synthetic-demo-session', await verifyStaff('synthetic-demo-session'))}>Enter synthetic demo workspace <Icon name="arrow" size={16} /></button> :
        <form onSubmit={submit} className="auth-form">
          <label htmlFor="staff-token">Staff access token</label>
          <input
            id="staff-token"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            type="password"
            autoComplete="current-password"
            placeholder="Enter your assigned demo token"
            required
          />
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="button button-primary auth-submit" disabled={loading || !token.trim()}>
            {loading ? <span className="spinner" /> : 'Continue securely'}
            {!loading && <Icon name="arrow" size={16} />}
          </button>
        </form>
        }
        <div className="auth-footnote"><Icon name="shield" size={15} /> {isDemoMode ? 'Synthetic fictional records only. No backend connection is used.' : 'Staff role is verified by the API. Token stays in this browser session.'}</div>
      </div>
      </div>
      <div className="auth-rail"><span>Confidential review</span><span>·</span><span>Synthetic records only</span><span>·</span><span>EarlySignal AI</span></div>
    </main>
  )
}
