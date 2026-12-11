import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getStudents } from './api'
import { Icon } from './components/Icons'
import type { Student } from './types'

type PublicPage = 'home' | 'demo'
const nav = [
  ['Overview', 'overview'], ['The Challenge', 'challenge'], ['Our Solution', 'solution'],
  ['Who Benefits', 'benefits'], ['How It Works', 'how-it-works'],
] as const

export function PublicSite({ page }: { page: PublicPage }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [students, setStudents] = useState<Student[]>([])
  const [dataState, setDataState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [activeDemo, setActiveDemo] = useState(0)

  useEffect(() => {
    let active = true
    getStudents().then((rows) => { if (active) { setStudents(rows); setDataState('ready') } })
      .catch(() => { if (active) setDataState('unavailable') })
    return () => { active = false }
  }, [])

  const departments = useMemo(() => {
    const groups = new Map<string, { count: number; attendance: number; assignments: number; engagement: number }>()
    students.forEach((student) => {
      const group = groups.get(student.program) ?? { count: 0, attendance: 0, assignments: 0, engagement: 0 }
      group.count += 1
      group.attendance += student.current_engagement.attendance_pct
      group.assignments += student.current_engagement.assignment_completion_pct
      group.engagement += student.current_engagement.learning_engagement_pct
      groups.set(student.program, group)
    })
    return [...groups.entries()].map(([program, group]) => ({
      program: program.length > 15 ? `${program.slice(0, 14)}…` : program,
      students: group.count,
      average: Math.round((group.attendance + group.assignments + group.engagement) / (group.count * 3)),
    })).sort((a, b) => b.students - a.students).slice(0, 7)
  }, [students])

  const links = page === 'home' ? nav.map(([label, id]) => ({ label, href: `#${id}` })) : nav.map(([label, id]) => ({ label, href: `/#${id}` }))
  const demos = [
    { icon: 'users' as const, title: 'Student Monitoring', kicker: '01 · SEE THE WHOLE PICTURE', text: 'Explore engagement trends across synthetic student records, with visibility by academic program.', action: 'Explore monitoring' },
    { icon: 'pulse' as const, title: 'Early Warning Intelligence', kicker: '02 · UNDERSTAND THE CHANGE', text: 'See how transparent backend rules surface meaningful changes, with the indicators and explanations behind each alert.', action: 'Explore early warning' },
    { icon: 'briefcase' as const, title: 'Coordinated Student Support', kicker: '03 · KEEP PEOPLE IN CONTROL', text: 'Review an alert, record a staff decision, and follow any approved support case through its next steps.', action: 'Explore support' },
  ]

  return <div className="public-site">
    <header className="public-nav">
      <a className="public-brand" href="/" aria-label="EarlySignal AI home"><span className="public-logo"><Icon name="pulse" size={21} /></span><span>EarlySignal <b>AI</b></span></a>
      <button className="public-menu-toggle" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'} /></button>
      <nav className={menuOpen ? 'public-links public-links-open' : 'public-links'} aria-label="Product navigation">
        {links.map(({ label, href }, i) => <a className={i === 0 && page === 'home' ? 'public-link-current' : ''} href={href} key={label} onClick={() => setMenuOpen(false)}>{label}</a>)}
        <a className="public-demo-link" href="/demo">View Demo <Icon name="arrow" size={15} /></a>
      </nav>
    </header>

    {page === 'home' ? <>
      <main>
        <section className="public-hero" id="overview">
          <div className="hero-grid-text"><span className="challenge-name">SERVICE NOW VIRTUAL CO-INNOVATION DAY</span>
            <div className="challenge-track"><span>TRACK 02</span><h2>EARLY WARNING SYSTEM</h2></div>
            <p className="challenge-statement">“Spot students who may need help before crisis.”</p>
            <h1>See the signals.<br /><span>Support students sooner.</span></h1>
            <p>An intelligent early-warning platform helping universities identify student engagement changes and coordinate timely, human-led support.</p>
            <div className="hero-actions"><a className="public-cta" href="#solution">Explore Our Solution <Icon name="arrow" size={17} /></a><a className="public-cta-outline" href="/demo">View Demo <Icon name="play" size={15} /></a></div>
            <div className="hero-trust"><span><Icon name="shield" size={15} /> Human-led by design</span><span><Icon name="spark" size={15} /> Explainable rules</span><span><Icon name="users" size={15} /> Synthetic records</span></div>
          </div>
          <div className="hero-visual" aria-label="Illustration of engagement signals moving into a coordinated support workflow">
            <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" /><div className="visual-orbit orbit-three" />
            <span className="visual-node node-attendance"><i /><b>Attendance</b><small>Engagement signal</small></span>
            <span className="visual-node node-assignments"><i /><b>Assignments</b><small>Engagement signal</small></span>
            <span className="visual-node node-learning"><i /><b>Learning activity</b><small>Engagement signal</small></span>
            <span className="visual-core"><Icon name="spark" size={31} /><b>EarlySignal</b><small>Rule-based insight</small></span>
            <span className="visual-review"><span className="review-avatar"><Icon name="users" size={17} /></span><span><b>Staff review</b><small>People decide what happens next</small></span><Icon name="arrow" size={16} /></span>
            <div className="visual-caption">Illustrative workflow · synthetic demonstration</div>
          </div>
          <a className="hero-scroll" href="#challenge"><span /> Discover the approach <Icon name="arrow" size={14} /></a>
        </section>

        <section className="public-section challenge-section" id="challenge">
          <div className="section-intro"><span className="section-kicker">THE CHALLENGE</span><h2>Student support needs<br /><em>a clearer signal.</em></h2></div>
          <div className="challenge-copy"><p>Universities support students across many courses, services and systems. Changes in attendance, assignment completion and learning engagement can be difficult to bring together early enough for a thoughtful staff conversation.</p><div className="scenario-note"><span className="scenario-icon"><Icon name="info" size={17} /></span><p><b>A fictional hackathon scenario</b><br />This prototype explores how a university might coordinate earlier outreach. It uses synthetic records and does not present verified institutional outcomes or real-world statistics.</p></div></div>
          <div className="challenge-points"><article><span>01</span><h3>Signals are spread out</h3><p>Different engagement indicators can live in separate academic workflows.</p></article><article><span>02</span><h3>Change can be easy to miss</h3><p>Staff need a practical way to notice meaningful movement between periods.</p></article><article><span>03</span><h3>Support is personal</h3><p>A useful signal should lead to a person reviewing context and choosing a next step.</p></article></div>
        </section>

        <section className="track-band"><div className="track-mark"><Icon name="spark" size={23} /></div><div><span className="section-kicker">OUR CO-INNOVATION CHALLENGE</span><h2>Why Track 2 — Early Warning System?</h2><p>We chose this track to explore a transparent way to bring engagement changes into view, so authorized university staff can decide whether a confidential follow-up is appropriate.</p></div><a href="/demo">See the concept <Icon name="arrow" size={15} /></a></section>

        <section className="public-section solution-section" id="solution">
          <div className="section-intro"><span className="section-kicker">OUR SOLUTION</span><h2>Make the next step<br /><em>clear and human.</em></h2><p>EarlySignal AI connects engagement patterns to an explainable staff workflow.</p></div>
          <div className="solution-cards"><article className="solution-card solution-card-featured"><span className="feature-icon"><Icon name="pulse" /></span><span className="feature-index">01 / NOTICE</span><h3>Notice meaningful change</h3><p>Compare previous and current engagement indicators using clear, configurable thresholds.</p><div className="mini-bars"><i style={{ height: '68%' }} /><i style={{ height: '84%' }} /><i style={{ height: '54%' }} /><i style={{ height: '76%' }} /><i style={{ height: '42%' }} /><i style={{ height: '61%' }} /><i style={{ height: '35%' }} /></div><small>Illustrative engagement pattern</small></article>
            <article className="solution-card"><span className="feature-icon feature-purple"><Icon name="search" /></span><span className="feature-index">02 / EXPLAIN</span><h3>Show the reasons</h3><p>Each alert describes which indicators changed, by how much, and why the configured rule fired.</p><div className="explain-chip"><Icon name="check" size={14} /> Attendance <b>−18 pp</b></div><div className="explain-chip"><Icon name="check" size={14} /> Assignments <b>−12 pp</b></div></article>
            <article className="solution-card"><span className="feature-icon feature-green"><Icon name="users" /></span><span className="feature-index">03 / SUPPORT</span><h3>Coordinate staff action</h3><p>Authorized staff review, approve or dismiss, and document follow-up in an auditable workflow.</p><div className="human-stamp"><Icon name="shield" size={16} /><span><b>Human decision required</b><small>No automated student action</small></span></div></article></div>
        </section>

        <section className="public-section benefit-section" id="benefits"><div className="section-intro"><span className="section-kicker">WHO USES EARLYSIGNAL AI?</span><h2>One shared view.<br /><em>Many ways to help.</em></h2><p>Designed around the people who coordinate student support.</p></div><div className="benefit-grid">{[
          ['users','Students','Receive timely opportunities to connect with university support.'],['book','Academic Advisors','Review prioritized alerts and identify students whose engagement patterns need attention.'],['briefcase','Student Support Teams','Coordinate support cases, follow-ups and outcomes.'],['grid','University Administrators','Understand engagement trends across departments.'],
        ].map(([icon,title,copy]) => <article className="benefit-card" key={title}><span><Icon name={icon as 'users' | 'book' | 'briefcase' | 'grid'} size={20} /></span><h3>{title}</h3><p>{copy}</p><Icon name="arrow" className="benefit-arrow" size={16} /></article>)}</div></section>

        <section className="application-section">
          <div className="application-heading"><span className="section-kicker">WHERE CAN IT BE APPLIED?</span><h2>See engagement changes<br /><em>across the student journey.</em></h2><p>Bring key academic engagement signals into one staff support workflow.</p></div>
          <div className="application-grid">{[
            ['pulse','Attendance Monitoring','Identify significant attendance declines.','01'],
            ['book','Assignment Tracking','Detect repeated missed or incomplete assignments.','02'],
            ['spark','Learning Platform Engagement','Identify meaningful changes in learning activity.','03'],
            ['briefcase','Student Support Coordination','Manage confidential reviews and follow-up cases.','04'],
          ].map(([icon,title,copy,number]) => <article className="application-card" key={title}><div className="application-card-top"><span className="application-icon"><Icon name={icon as 'pulse' | 'book' | 'spark' | 'briefcase'} size={20} /></span><small>{number}</small></div><h3>{title}</h3><p>{copy}</p><div className="application-motif"><i /><i /><i /><i /><i /><span>ENGAGEMENT SIGNAL</span></div></article>)}</div>
        </section>

        <section className="why-section"><div className="why-heading"><span className="section-kicker">WHY EARLYSIGNAL AI?</span><h2>Make attention easier<br />to focus and coordinate.</h2><p>Clear signals help authorized teams organize their review. People always choose the next step.</p></div><div className="why-grid">{[
          ['01','spark','Earlier visibility','Bring significant changes into view for staff consideration.'],['02','search','Prioritized staff attention','Help staff review rule-generated alerts in a clear queue.'],['03','briefcase','Connected support workflows','Carry approved reviews into assigned cases and follow-up tracking.'],['04','shield','Human-led decisions','Keep review, approval and support decisions with authorized people.'],
        ].map(([number,icon,title,copy]) => <article className="why-card" key={number}><span className="why-number">{number}</span><span className="why-icon"><Icon name={icon as 'spark' | 'search' | 'briefcase' | 'shield'} size={20} /></span><h3>{title}</h3><p>{copy}</p></article>)}</div></section>

        <section className="how-section" id="how-it-works"><div className="how-heading"><span className="section-kicker">COMPLETE SOLUTION JOURNEY</span><h2>From engagement data<br />to coordinated follow-up.</h2><p>A transparent sequence with a person making every support decision.</p></div><div className="workflow-line workflow-six">{[
          ['01','Student Engagement Data','Synthetic academic engagement records'],['02','Early Warning Engine','Transparent, configurable rules'],['03','Prioritized Alerts','Changes and reasons are surfaced'],['04','Human Review','Authorized staff approve or dismiss'],['05','Support Case Creation','A case follows staff approval'],['06','Follow-up','Status and outcomes are recorded'],
        ].map(([number,title,copy],i) => <article className="workflow-step" key={number}><div className="workflow-node"><span>{number}</span>{i < 5 && <i />}</div><h3>{title}</h3><p>{copy}</p></article>)}</div></section>

        <section className="impact-section"><div><span className="section-kicker">BENEFITS & EXPECTED IMPACT</span><h2>Help teams focus their attention.</h2><p>EarlySignal AI is a hackathon prototype. Its intended value is to make engagement changes easier to review and support work easier to coordinate. Any impact would need to be evaluated with a university using appropriate governance and evidence.</p></div><div className="impact-callout"><Icon name="spark" size={21} /><b>Designed for a better-informed conversation.</b><span>Not a student score. Not an automated decision.</span></div></section>

        <section className="responsible-section"><div className="responsible-art"><span className="responsible-shield"><Icon name="shield" size={43} /></span><i /><i /><i /></div><div><span className="section-kicker">RESPONSIBLE AI & PRIVACY</span><h2>Signals guide staff.<br /><em>People make decisions.</em></h2><p>EarlySignal AI identifies engagement changes, not mental-health conditions. It does not diagnose or predict suicide, punish or automatically label students. Authorized university staff make every support decision.</p><ul><li><Icon name="check" size={16} /> Synthetic student data in this prototype</li><li><Icon name="check" size={16} /> Transparent, configurable rule-based alerts</li><li><Icon name="check" size={16} /> Role-protected review and an audit trail</li><li><Icon name="check" size={16} /> Confidential, human-led follow-up</li></ul></div></section>
        <section className="closing-cta"><span className="section-kicker">EXPLORE THE PROTOTYPE</span><h2>Every signal deserves attention.<br />Every student deserves support.</h2><p>Discover how EarlySignal AI helps universities move from fragmented information to coordinated, human-led support.</p><a className="public-cta" href="/demo">Explore Interactive Demo <Icon name="arrow" size={17} /></a></section>
      </main>
      <PublicFooter />
    </> : <>
      <main className="demo-page">
        <section className="demo-hero"><span className="public-kicker"><i /> EARLYSIGNAL AI · DEMO LIBRARY</span><h1>Experience EarlySignal AI<br /><span>in action.</span></h1><p>Discover how early engagement signals become meaningful, human-led student support.</p><div className="demo-hero-meta"><span><Icon name="shield" size={15} /> Staff decisions stay human</span><span><Icon name="database" size={15} /> Synthetic data only</span><span><Icon name="spark" size={15} /> Explainable rules</span></div></section>
        <section className="demo-content"><div className="demo-intro"><div><span className="section-kicker">EXPLORE THE EXPERIENCE</span><h2>One connected support journey.</h2></div><p>Select a stage to explore the product capabilities. Live population and program figures below come from the synthetic student API when available.</p></div>
          <div className="demo-cards">{demos.map((demo,i) => <button key={demo.title} className={`demo-card ${activeDemo === i ? 'demo-card-active' : ''}`} onClick={() => setActiveDemo(i)} aria-pressed={activeDemo === i}><span className="demo-card-icon"><Icon name={demo.icon} size={21} /></span><small>{demo.kicker}</small><strong>{demo.title}</strong><span className="demo-card-text">{demo.text}</span><span className="demo-card-action">{demo.action}<Icon name="arrow" size={15} /></span></button>)}</div>
          <article className="demo-stage">
            <div className="demo-stage-copy"><span className="section-kicker">{demos[activeDemo].kicker}</span><h3>{demos[activeDemo].title}</h3><p>{demos[activeDemo].text}</p>
              {activeDemo === 0 && <div className="demo-live-stats"><div><small>Student records</small><b>{dataState === 'ready' ? students.length : dataState === 'loading' ? '…' : '—'}</b><span>{dataState === 'unavailable' ? 'API unavailable' : 'Synthetic API data'}</span></div><div><small>Programs represented</small><b>{dataState === 'ready' ? new Set(students.map((student) => student.program)).size : '—'}</b><span>Computed from records</span></div><div><small>Current average engagement</small><b>{dataState === 'ready' && students.length ? `${Math.round(students.reduce((sum,s) => sum + s.current_engagement.attendance_pct + s.current_engagement.assignment_completion_pct + s.current_engagement.learning_engagement_pct,0)/(students.length*3))}%` : '—'}</b><span>Three indicators averaged</span></div></div>}
              {activeDemo === 1 && <div className="demo-rule-list"><span><i /> Compare previous and current indicator values</span><span><i /> Apply configured backend thresholds</span><span><i /> Explain each triggered indicator and change</span><span><i /> Queue alerts for staff review</span></div>}
              {activeDemo === 2 && <div className="demo-rule-list"><span><i /> Advisor or admin reviews the alert</span><span><i /> Approval creates a support case</span><span><i /> Dismissal records a note without a case</span><span><i /> Support team records status and outcomes</span></div>}
            </div>
            {activeDemo === 0 ? <div className="demo-chart"><div className="demo-chart-heading"><b>Program overview</b><span>Current average engagement · synthetic API</span></div>{dataState === 'ready' && departments.length ? <ResponsiveContainer width="100%" height={250}><BarChart data={departments} margin={{ top: 12,right: 10,left: -20,bottom: 4 }}><CartesianGrid stroke="#e7edf0" vertical={false} /><XAxis dataKey="program" tick={{ fontSize: 10,fill: '#758999' }} axisLine={false} tickLine={false} /><YAxis domain={[0,100]} tick={{ fontSize: 9,fill: '#8798a5' }} axisLine={false} tickLine={false} /><Tooltip formatter={(value, name) => [name === 'average' ? `${value}%` : value, name === 'average' ? 'Average engagement' : 'Student records']} /><Bar dataKey="average" fill="#18a99c" radius={[6,6,0,0]} maxBarSize={43} /></BarChart></ResponsiveContainer> : <div className="demo-chart-empty">{dataState === 'loading' ? 'Loading synthetic API data…' : 'Student API data is unavailable. Start the backend to explore live synthetic records.'}</div>}</div> : <div className="demo-illustration"><div className={`demo-illustration-orb demo-orb-${activeDemo}`}><Icon name={activeDemo === 1 ? 'pulse' : 'briefcase'} size={34} /></div><div className="demo-flow-label">{activeDemo === 1 ? 'Transparent warning rules' : 'Human-led support workflow'}</div><div className="demo-flow-path"><span>Signal</span><i /><span>Staff</span><i /><span>{activeDemo === 1 ? 'Review' : 'Follow-up'}</span></div><small>No real student information is shown on this public page.</small></div>}
          </article>
          <div className="demo-launch-row"><div><b>Ready to explore the working prototype?</b><span>Sign in with your authorized staff token to access the live application.</span></div><a className="public-cta" href="/app">Launch Interactive Prototype <Icon name="arrow" size={17} /></a></div>
          <p className="demo-disclaimer"><Icon name="info" size={15} /> This hackathon prototype uses synthetic records and a local case-management simulation by default. No real ServiceNow instance is implied.</p>
        </section>
      </main>
      <PublicFooter />
    </>}
  </div>
}

function PublicFooter() {
  return <footer className="public-footer"><div className="footer-main"><a className="public-brand" href="/"><span className="public-logo"><Icon name="pulse" size={20} /></span><span>EarlySignal <b>AI</b></span></a><p>See the signals. Support students sooner.<br />An explainable, human-led support prototype.</p><div className="footer-actions"><a href="/">Product overview</a><a href="/demo">View demo</a><a href="/app">Staff sign-in</a></div></div><div className="footer-bottom"><span>EarlySignal AI · ServiceNow Virtual Co-Innovation Day · Track 2</span><span>Synthetic demonstration data · Human-led decisions</span></div></footer>
}
