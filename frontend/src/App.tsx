import { useCallback, useEffect, useState } from 'react'
import { describeApiError, getAlerts, getCases, getIntegrationStatus, getStudents, isDemoMode, isUnauthorized, verifyStaff } from './api'
import { Icon } from './components/Icons'
import { StaffSignIn } from './components/StaffSignIn'
import { AlertsPage } from './pages/AlertsPage'
import { CasesPage } from './pages/CasesPage'
import { DashboardPage } from './pages/DashboardPage'
import { StudentsPage } from './pages/StudentsPage'
import type { AlertRecord, IntegrationStatus, StaffIdentity, Student, SupportCase } from './types'

type Page = 'dashboard' | 'students' | 'alerts' | 'cases'
interface StaffSession { token: string; identity: StaffIdentity }

const pageCopy: Record<Page, { title: string; eyebrow: string }> = {
  dashboard: { title: 'Overview', eyebrow: 'STUDENT SUPPORT' },
  students: { title: 'Student engagement', eyebrow: 'STUDENT DIRECTORY' },
  alerts: { title: 'Alerts & staff review', eyebrow: 'EARLY WARNING SYSTEM' },
  cases: { title: 'Support cases', eyebrow: 'CASE MANAGEMENT' },
}

const navItems: { key: Page; label: string; icon: 'grid' | 'users' | 'pulse' | 'briefcase' }[] = [
  { key: 'dashboard', label: 'Admin dashboard', icon: 'grid' },
  { key: 'students', label: 'Student engagement', icon: 'users' },
  { key: 'alerts', label: 'Early warning alerts', icon: 'pulse' },
  { key: 'cases', label: 'Support case management', icon: 'briefcase' },
]

function readSession(): StaffSession | null {
  if (isDemoMode) return { token: 'synthetic-demo-session', identity: { identity: 'demo-advisor', role: 'admin' } }
  try {
    const stored = sessionStorage.getItem('earlysig.staff-session')
    return stored ? JSON.parse(stored) as StaffSession : null
  } catch { return null }
}

function App() {
  const [session, setSession] = useState<StaffSession | null>(readSession)
  const [page, setPage] = useState<Page>('dashboard')
  const [focusedAlertId, setFocusedAlertId] = useState<string | null>(null)
  const [students, setStudents] = useState<Student[]>([])
  const [alerts, setAlerts] = useState<AlertRecord[]>([])
  const [cases, setCases] = useState<SupportCase[]>([])
  const [integration, setIntegration] = useState<IntegrationStatus | null>(null)
  const [loading, setLoading] = useState(Boolean(session))
  const [dataError, setDataError] = useState('')
  const [toast, setToast] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  const loadData = useCallback(async (token: string) => {
    const [studentRows, alertRows, caseRows, integrationStatus] = await Promise.all([
      getStudents(), getAlerts(token), getCases(token), getIntegrationStatus(),
    ])
    setStudents(studentRows)
    setAlerts(alertRows)
    setCases(caseRows)
    setIntegration(integrationStatus)
  }, [])

  useEffect(() => {
    if (!session) { setLoading(false); return }
    let active = true
    setLoading(true)
    setDataError('')
    void (async () => {
      try {
        const identity = await verifyStaff(session.token)
        if (!active) return
        const validSession = { ...session, identity }
        sessionStorage.setItem('earlysig.staff-session', JSON.stringify(validSession))
        setSession(validSession)
        await loadData(session.token)
      } catch (problem: unknown) {
        if (!active) return
        setDataError(describeApiError(problem))
        if (isUnauthorized(problem)) {
          sessionStorage.removeItem('earlysig.staff-session')
          setSession(null)
        }
      } finally { if (active) setLoading(false) }
    })()
    return () => { active = false }
  }, [session?.token, loadData])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 4500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const refresh = useCallback(async () => {
    if (!session) return
    setDataError('')
    try { await loadData(session.token) }
    catch (problem) { setDataError(describeApiError(problem)); throw problem }
  }, [loadData, session])

  function signedIn(token: string, identity: StaffIdentity) {
    const nextSession = { token, identity }
    sessionStorage.setItem('earlysig.staff-session', JSON.stringify(nextSession))
    setSession(nextSession)
  }

  function signOut() {
    sessionStorage.removeItem('earlysig.staff-session')
    setSession(null)
    setStudents([])
    setAlerts([])
    setCases([])
    setIntegration(null)
    setPage('dashboard')
  }

  if (!session) return <StaffSignIn onSignedIn={signedIn} />
  if (loading) return <main className="boot-screen"><span className="brand-mark"><Icon name="pulse" /></span><span className="spinner spinner-dark" /><p>Connecting to student support data…</p></main>

  const copy = pageCopy[page]
  const initials = session.identity.identity.replace('demo-', '').slice(0, 2).toUpperCase()

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand"><div className="brand-mark"><Icon name="pulse" size={21} /></div><div><strong>EarlySignal <span>AI</span></strong><small>STUDENT SUPPORT</small></div><button className="mobile-close" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><Icon name="close" /></button></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navItems.map((item) => <button key={item.key} onClick={() => { setPage(item.key); setMenuOpen(false) }} className={`nav-item ${page === item.key ? 'nav-item-active' : ''}`} aria-current={page === item.key ? 'page' : undefined}><Icon name={item.icon} size={18} /><span>{item.label}</span>{item.key === 'alerts' && alerts.some((alert) => alert.review_status === 'needs_review') && <i className="nav-count">{alerts.filter((alert) => alert.review_status === 'needs_review').length}</i>}</button>)}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-note"><span className="sidebar-note-icon"><Icon name="shield" size={16} /></span><strong>Human-led by design</strong><p>Signals support a conversation. People make every decision.</p></div>
        <button className="profile-button" onClick={signOut}><span className="profile-avatar">{initials}</span><span className="profile-copy"><strong>{session.identity.identity}</strong><small>{session.identity.role.replaceAll('_', ' ')}</small></span><Icon name="logout" size={16} className="profile-logout" /></button>
      </aside>

      {menuOpen && <button className="mobile-backdrop" aria-label="Close navigation overlay" onClick={() => setMenuOpen(false)} />}
      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Icon name="menu" /></button>
          <div className="topbar-title"><span>{copy.eyebrow}</span><strong>{copy.title}</strong></div>
          <div className="topbar-actions"><span className="api-status"><i /> {isDemoMode ? 'Synthetic demo data' : 'API connected'}</span><button className="icon-button" onClick={() => void refresh().then(() => setToast(isDemoMode ? 'Synthetic demo data refreshed.' : 'Data refreshed from the API.')).catch(() => undefined)} aria-label="Refresh data"><Icon name="refresh" size={17} /></button><div className="topbar-avatar" title={session.identity.identity}>{initials}</div></div>
        </header>
        {dataError && <div className="global-error" role="alert"><Icon name="close" size={16} /><span>{dataError}</span><button className="text-button" onClick={() => void refresh()}>Retry</button></div>}
        {isDemoMode && <div className="notice-bar notice-bar-soft demo-mode-banner"><span className="notice-icon"><Icon name="info" size={16} /></span><p><strong>Frontend demo mode.</strong> All student, alert, engagement, and case records are synthetic and stored in this browser. No backend or ServiceNow instance is contacted.</p></div>}
        <div className="page-content">
          {page === 'dashboard' && <DashboardPage students={students} alerts={alerts} cases={cases} identity={session.identity} integration={integration} token={session.token} onRefresh={refresh} onSuccess={setToast} onGoAlerts={() => { setFocusedAlertId(null); setPage('alerts') }} onGoCases={() => setPage('cases')} onOpenAlert={(alertId) => { setFocusedAlertId(alertId); setPage('alerts') }} />}
          {page === 'students' && <StudentsPage students={students} />}
          {page === 'alerts' && <AlertsPage alerts={alerts} identity={session.identity} token={session.token} onChanged={refresh} onSuccess={setToast} initialAlertId={focusedAlertId} />}
          {page === 'cases' && <CasesPage cases={cases} identity={session.identity} token={session.token} onChanged={refresh} onSuccess={setToast} />}
        </div>
      </main>
      {toast && <div className="toast" role="status"><span className="toast-check"><Icon name="check" size={15} /></span>{toast}<button aria-label="Dismiss message" onClick={() => setToast('')}><Icon name="close" size={15} /></button></div>}
    </div>
  )
}

export default App
