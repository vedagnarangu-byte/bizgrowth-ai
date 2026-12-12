import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Compass, RotateCcw, Sparkles } from 'lucide-react'
import PublicHeader from '../components/PublicHeader'
import { startDemoSession } from '../demo'

const steps = [
  { title: 'Business overview', path: '/', label: 'Overview', text: 'Start with revenue, recorded expenses, profit, margin, growth, monthly trends, customer summary, and detected alerts.' },
  { title: 'Data upload and validation', path: '/data', label: 'Data management', text: 'Upload a supported CSV or Excel file. Review accepted, rejected, and duplicate rows before relying on its figures.' },
  { title: 'Sales and financial analytics', path: '/sales', label: 'Sales analytics', secondaryPath: '/finance', secondaryLabel: 'Financial analytics', text: 'Compare product and monthly sales performance with the expense categories behind recorded profitability.' },
  { title: 'Inventory and customer intelligence', path: '/inventory', label: 'Inventory analytics', secondaryPath: '/customers', secondaryLabel: 'Customer analytics', text: 'Review reorder thresholds, latest stock snapshots, customer counts, and repeat-purchase activity.' },
  { title: 'Automated risk detection', path: '/', label: 'Business overview', text: 'Risk rules flag sales declines, margin pressure, low stock, and possible excess inventory. Open an alert to see its evidence and suggested review.' },
  { title: 'AI-powered analysis', path: '/assistant', label: 'Business assistant', text: 'Ask a bounded business question. Verified observations are calculated by the backend; AI-generated possible factors are labelled as hypotheses.' },
  { title: 'Growth recommendations', path: '/recommendations', label: 'Recommendations', text: 'Generate prioritized suggestions, inspect the supporting evidence and period, and review their limitations before proposing work.' },
  { title: 'Human approval', path: '/actions', label: 'Action plans', text: 'Recommendations become proposed actions. An owner must approve or reject them; the system does not purchase, pay, or contact anyone.' },
  { title: 'Workflow management', path: '/actions', label: 'Action board', text: 'Assign an approved action, set a due date, and move it through progress to completion. The board and table views show the same records.' },
  { title: 'Business review and reports', path: '/reports', label: 'Reports', text: 'Download a period-based PDF or CSV summary of calculated metrics and detected risks for review with your team.' },
]

export default function GuidedTour() {
  const [index, setIndex] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const step = steps[index]
  const signedIn = Boolean(localStorage.getItem('bizgrowth_token'))

  const openWorkspace = async () => {
    await openPath(step.path)
  }

  const openPath = async path => {
    setError('')
    if (signedIn) {
      window.open(path, '_blank', 'noopener,noreferrer')
      return
    }
    setBusy(true)
    try {
      await startDemoSession()
      window.location.assign(path)
    } catch (reason) {
      setError(reason.message)
      setBusy(false)
    }
  }

  return (
    <div className="marketing-page tour-page">
      <PublicHeader/>
      <main className="tour-main">
        <div className="tour-intro"><span className="eyebrow"><Compass size={14}/> OPTIONAL PRODUCT TOUR</span><h1>A ten-step look at the business workflow.</h1><p>Move at your own pace. Skip any step, open real workspace screens in a new tab, or start a fictional demo whenever you are ready.</p></div>
        <section className="tour-card" aria-labelledby="tour-step-title">
          <div className="tour-progress-head"><span>STEP {index + 1} OF {steps.length}</span><button type="button" className="tour-reset" onClick={() => setIndex(0)}><RotateCcw size={14}/> Restart</button></div>
          <div className="tour-progress" role="progressbar" aria-label="Tour progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}><span style={{ width: `${((index + 1) / steps.length) * 100}%` }}/></div>
          <div className="tour-step-copy"><span className="tour-step-number">{String(index + 1).padStart(2, '0')}</span><div><h2 id="tour-step-title">{step.title}</h2><p>{step.text}</p></div></div>
          <div className="tour-step-links">
            <button type="button" className="secondary" onClick={openWorkspace} disabled={busy}>{busy ? 'Preparing demo…' : `Open ${step.label}`}</button>
            {step.secondaryPath && <button type="button" className="tour-text-button" onClick={() => openPath(step.secondaryPath)} disabled={busy}>{step.secondaryLabel} <ArrowRight size={14}/></button>}
          </div>
          {error && <p className="marketing-error" role="alert">{error}</p>}
          <div className="tour-step-dots" aria-label="Choose a tour step">{steps.map((item, stepIndex) => <button key={item.title} type="button" aria-label={`Go to step ${stepIndex + 1}: ${item.title}`} aria-current={stepIndex === index ? 'step' : undefined} onClick={() => setIndex(stepIndex)}><span className={stepIndex < index ? 'completed' : ''}>{stepIndex < index ? <Check size={11}/> : stepIndex + 1}</span></button>)}</div>
          <div className="tour-controls"><Link to="/" className="tour-skip">Exit tour</Link><div><button type="button" className="secondary" onClick={() => setIndex(value => Math.max(0, value - 1))} disabled={index === 0}><ArrowLeft size={15}/> Previous</button><button type="button" className="primary" onClick={() => setIndex(value => Math.min(steps.length - 1, value + 1))} disabled={index === steps.length - 1}>Next step <ArrowRight size={15}/></button></div></div>
        </section>
        <p className="tour-note"><Sparkles size={14}/> This tour describes current application behaviour. It does not claim that suggested actions cause a financial outcome.</p>
      </main>
      <footer className="marketing-footer"><Link to="/" className="public-brand"><span className="public-brand-mark"><Sparkles size={15}/></span><span>BizGrowth <b>AI</b></span></Link><Link to="/about">Project overview</Link></footer>
    </div>
  )
}
