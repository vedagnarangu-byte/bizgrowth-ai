import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Database, FileSpreadsheet, GitBranch, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react'
import PublicHeader from '../components/PublicHeader'
import { startDemoSession } from '../demo'

const architecture = [
  ['1', 'Business records', 'CSV / Excel uploads with row validation and duplicate handling'],
  ['2', 'Deterministic analysis', 'Tenant-scoped storage, period calculations, and explicit risk rules'],
  ['3', 'Optional AI explanation', 'Aggregated evidence only; untrusted prompts; validated qualitative output'],
  ['4', 'Human-reviewed workflow', 'Proposed recommendation → owner approval → assigned work → report'],
]

export default function ProjectOverview() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const launchDemo = async () => {
    setBusy(true)
    setError('')
    try {
      await startDemoSession()
      window.location.assign('/')
    } catch (reason) {
      setError(reason.message)
      setBusy(false)
    }
  }

  return (
    <div className="marketing-page">
      <PublicHeader/>
      <main className="overview-page">
        <section className="overview-hero">
          <span className="eyebrow">PROJECT OVERVIEW · ENTERPRISE AI</span>
          <h1>Business growth decisions grounded in operational evidence.</h1>
          <p>BizGrowth AI is a decision-support prototype for MSME owners and managers who need to connect fragmented operating records with a clear, reviewable follow-up workflow.</p>
          <div className="marketing-actions">
            <button type="button" className="primary marketing-primary" onClick={launchDemo} disabled={busy}>
              {busy ? 'Preparing demo…' : 'Explore the live demo'} <ArrowRight size={16}/>
            </button>
            <Link to="/tour" className="marketing-secondary">Take the guided tour</Link>
          </div>
          {error && <p className="marketing-error" role="alert">{error}</p>}
        </section>

        <section className="overview-section overview-two-column">
          <article className="overview-card">
            <span className="overview-icon"><Database size={19}/></span>
            <h2>Problem</h2>
            <p>Small teams often review sales, expenses, inventory, and customer activity in separate spreadsheets. That fragmentation makes it harder to notice trends, validate assumptions, and assign follow-up.</p>
          </article>
          <article className="overview-card">
            <span className="overview-icon"><Sparkles size={19}/></span>
            <h2>Proposed solution</h2>
            <p>Bring supported records into one workspace, calculate business metrics deterministically, detect configured risks, and use optional AI to help explain evidence before a person approves an action.</p>
          </article>
        </section>

        <section className="overview-section">
          <div className="overview-heading"><span className="eyebrow">DATA AND DECISION FLOW</span><h2>Designed to keep evidence and responsibility visible.</h2></div>
          <ol className="architecture-flow">
            {architecture.map(([number, title, detail]) => (
              <li key={title}><span className="architecture-number">{number}</span><div><h3>{title}</h3><p>{detail}</p></div></li>
            ))}
          </ol>
          <p className="architecture-note"><GitBranch size={16}/> Analytics and business rules remain available without an AI provider. AI does not execute payments, purchasing, or external communications.</p>
        </section>

        <section className="overview-section overview-two-column">
          <article className="overview-card">
            <span className="overview-icon"><FileSpreadsheet size={19}/></span>
            <h2>Current capabilities</h2>
            <ul className="overview-list">
              <li>CSV/XLSX upload validation and duplicate protection</li>
              <li>Sales, expenses, recorded profit, margin, inventory and repeat-customer analytics</li>
              <li>Rule-based risk detection and evidence-backed recommendations</li>
              <li>Owner approval, action assignment, status tracking and PDF/CSV reports</li>
              <li>Per-visitor fictional demo workspaces with six-hour access tokens</li>
            </ul>
          </article>
          <article className="overview-card">
            <span className="overview-icon"><LockKeyhole size={19}/></span>
            <h2>Security and privacy</h2>
            <ul className="overview-list">
              <li>JWT authentication and salted PBKDF2 password hashes</li>
              <li>Business-scoped data queries and role checks for consequential workflow steps</li>
              <li>AI context excludes customer names and includes bounded business aggregates</li>
              <li>Secrets are configured on the backend; production startup rejects short JWT secrets</li>
              <li>Demo records are fictional, tenant-isolated, and purged after expiry when a new demo is created</li>
            </ul>
            <p className="overview-caveat"><ShieldCheck size={15}/> Deploy behind HTTPS and configure a persistent production database before using real business data.</p>
          </article>
        </section>

        <section className="overview-section overview-stack">
          <div><span className="eyebrow">IMPLEMENTATION</span><h2>Technology and boundaries</h2></div>
          <div className="stack-tags"><span>React · Vite</span><span>FastAPI</span><span>SQLAlchemy</span><span>SQLite / PostgreSQL</span><span>Pandas</span><span>Recharts</span><span>Gemini (optional)</span></div>
          <p>Business currency is currently INR. The prototype does not connect to banking, ERP, payment, or purchasing systems. Profit is based on recorded expenses and is not a substitute for accounting statements. AI-generated factors are hypotheses, not causal findings or financial forecasts.</p>
        </section>
      </main>
      <footer className="marketing-footer"><Link to="/" className="public-brand"><span className="public-brand-mark"><Sparkles size={15}/></span><span>BizGrowth <b>AI</b></span></Link><span>Accurate capabilities, explicit limitations.</span><Link to="/tour">Guided tour</Link></footer>
    </div>
  )
}
