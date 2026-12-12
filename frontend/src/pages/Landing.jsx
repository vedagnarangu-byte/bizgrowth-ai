import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowDown, ArrowRight, BarChart3, Check, ClipboardCheck,
  ShieldCheck, Sparkles, Users,
} from 'lucide-react'
import PublicHeader from '../components/PublicHeader'
import { startDemoSession } from '../demo'

const capabilities = [
  {
    icon: BarChart3,
    title: 'Make sense of fragmented records',
    body: 'Bring sales, expenses, inventory, and customer activity into one workspace through CSV or Excel uploads.',
  },
  {
    icon: Sparkles,
    title: 'See the evidence behind advice',
    body: 'Deterministic metrics and risk rules form the evidence. Optional AI helps explain it; a clearly labelled fallback works without an AI key.',
  },
  {
    icon: ClipboardCheck,
    title: 'Move from insight to accountable work',
    body: 'Create a proposed action, have an owner approve it, assign responsibility, and track progress through completion.',
  },
]

export default function Landing() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const reduceMotion = useReducedMotion()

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
      <main>
        <section className="marketing-hero">
          <motion.div
            className="marketing-hero-copy"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: .45 }}
          >
            <span className="eyebrow"><span className="hero-status-dot"/> BUSINESS DECISIONS, WITH EVIDENCE</span>
            <h1>Know what changed.<br/><em>Decide what to do next.</em></h1>
            <p className="marketing-lede">
              BizGrowth AI helps small and growing businesses turn disconnected sales, expense,
              inventory, and customer records into a clear review-and-action workflow.
            </p>
            <div className="marketing-actions">
              <button type="button" className="primary marketing-primary" onClick={launchDemo} disabled={busy}>
                {busy ? 'Preparing your private demo…' : 'Explore the live demo'} <ArrowRight size={17}/>
              </button>
              <Link className="marketing-secondary" to="/about">How the system works <ArrowDown size={15}/></Link>
            </div>
            {error && <p className="marketing-error" role="alert">{error}</p>}
            <p className="demo-assurance"><ShieldCheck size={15}/> No registration or API key. A fictional workspace is created just for this visit.</p>
          </motion.div>

          <motion.div
            className="product-preview"
            initial={reduceMotion ? false : { opacity: 0, y: 16, rotate: 1 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: .55, delay: .08 }}
            aria-label="Illustration of the product workflow"
          >
            <div className="preview-window-bar"><span/><span/><span/><b>Decision workspace</b><i>Fictional demo preview</i></div>
            <div className="preview-content">
              <div className="preview-title"><div><small>BUSINESS OVERVIEW</small><strong>A clearer view of your business</strong></div><span className="preview-date">Sample records</span></div>
              <div className="preview-kpis" aria-hidden="true"><i/><i/><i/><i/></div>
              <div className="preview-chart">
                <div className="preview-chart-label"><span>Revenue & recorded expenses</span><small>Calculated from workspace data</small></div>
                <div className="preview-lines"><span/><span/><span/></div>
              </div>
              <div className="preview-bottom">
                <div className="preview-risk"><span className="preview-risk-icon">!</span><div><b>Business risk detected</b><small>Evidence links to the selected period</small></div></div>
                <div className="preview-action"><span><Check size={13}/></span><div><b>Owner review required</b><small>Proposed action · no automatic execution</small></div></div>
              </div>
            </div>
            <div className="preview-caption"><Sparkles size={14}/> Example interface. Live values are calculated from each workspace.</div>
          </motion.div>
        </section>

        <section className="marketing-proof" aria-label="Product principles">
          <span><Check size={15}/> Deterministic business calculations</span>
          <span><Check size={15}/> Workspace-level data separation</span>
          <span><Check size={15}/> Human approval before action</span>
        </section>

        <section className="marketing-section" id="capabilities">
          <div className="marketing-section-heading">
            <span className="eyebrow">FROM DATA TO DECISION</span>
            <h2>More than another dashboard.</h2>
            <p>One connected workflow for operators who need to understand a risk and follow through on a response.</p>
          </div>
          <div className="capability-grid">
            {capabilities.map(({ icon: Icon, title, body }, index) => (
              <motion.article
                className="capability-card"
                key={title}
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: .25 }}
                transition={{ duration: .3, delay: index * .07 }}
              >
                <span className={`capability-icon tone-${index}`}><Icon size={19}/></span>
                <span className="capability-index">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="workflow-strip" aria-labelledby="workflow-title">
          <div>
            <span className="eyebrow">A PRACTICAL ENTERPRISE AI LOOP</span>
            <h2 id="workflow-title">From business records to reviewed action.</h2>
            <p>AI can help explain and prioritize. The application calculates the numbers, shows the evidence, and leaves consequential decisions with people.</p>
          </div>
          <ol className="workflow-steps">
            {[
              ['Import', 'Validate uploaded records'],
              ['Analyze', 'Calculate metrics and detect risks'],
              ['Explain', 'Review evidence and possible factors'],
              ['Approve', 'Create and assign human-reviewed work'],
              ['Report', 'Track status and download a review'],
            ].map(([title, detail], index) => (
              <li key={title}><span>{index + 1}</span><div><b>{title}</b><small>{detail}</small></div></li>
            ))}
          </ol>
        </section>

        <section className="marketing-audience">
          <div className="audience-icon"><Users size={20}/></div>
          <div><span className="eyebrow">BUILT FOR MSME TEAMS</span><h2>Useful when decisions cannot wait for a data department.</h2><p>Owners and managers can review sales movement, recorded costs, stock thresholds, and repeat-customer activity in one place. It is decision support—not a substitute for accounting advice or verified source records.</p></div>
          <Link to="/about" className="text-link">Explore the project <ArrowRight size={15}/></Link>
        </section>

        <section className="marketing-final-cta">
          <div><span className="eyebrow">TRY IT WITH FICTIONAL DATA</span><h2>Explore the complete workflow.</h2><p>Your demo is isolated, marked as fictional, and expires automatically.</p></div>
          <button type="button" className="primary marketing-primary" onClick={launchDemo} disabled={busy}>
            {busy ? 'Preparing demo…' : 'Start a private demo'} <ArrowRight size={16}/>
          </button>
        </section>
      </main>
      <footer className="marketing-footer"><Link to="/" className="public-brand"><span className="public-brand-mark"><Sparkles size={15}/></span><span>BizGrowth <b>AI</b></span></Link><span>Decision support from your records, with people in control.</span><Link to="/about">Project overview</Link></footer>
    </div>
  )
}
