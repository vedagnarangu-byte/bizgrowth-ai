import React from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import { AlertCircle, Sparkles } from 'lucide-react'

const skeletonContent = {
  dashboard: <>
    <div className="skeleton skeleton-heading"/>
    <div className="skeleton-kpis">{Array.from({ length: 6 }, (_, index) => <div className="skeleton skeleton-kpi" key={index}/>)}</div>
    <div className="skeleton-charts"><div className="skeleton skeleton-chart"/><div className="skeleton skeleton-chart"/></div>
    <div className="skeleton-charts"><div className="skeleton skeleton-panel"/><div className="skeleton skeleton-panel"/></div>
  </>,
  analytics: <>
    <div className="skeleton skeleton-heading"/>
    <div className="skeleton-kpis skeleton-kpis-three">{Array.from({ length: 3 }, (_, index) => <div className="skeleton skeleton-kpi" key={index}/>)}</div>
    <div className="skeleton skeleton-chart skeleton-chart-wide"/>
    <div className="skeleton skeleton-table"/>
  </>,
  recommendations: <>
    <div className="skeleton skeleton-heading"/>
    <div className="skeleton-cards">{Array.from({ length: 3 }, (_, index) => <div className="skeleton skeleton-recommendation" key={index}/>)}</div>
  </>,
  actions: <>
    <div className="skeleton skeleton-heading"/>
    <div className="skeleton-board">{Array.from({ length: 4 }, (_, index) => <div className="skeleton skeleton-column" key={index}/>)}</div>
  </>,
  reports: <>
    <div className="skeleton skeleton-heading"/>
    <div className="skeleton-cards skeleton-report-cards"><div className="skeleton skeleton-report"/><div className="skeleton skeleton-report"/></div>
  </>,
  table: <>
    <div className="skeleton skeleton-heading"/>
    <div className="skeleton skeleton-table"/>
  </>,
}

export function PageSkeleton({ kind = 'analytics', label = 'Loading business information' }) {
  return (
    <div className={`page-skeleton page-skeleton-${kind}`} role="status" aria-label={label} aria-busy="true">
      <span className="sr-only">{label}</span>
      {skeletonContent[kind] || skeletonContent.analytics}
    </div>
  )
}

export function AppInitialization() {
  const reduceMotion = useReducedMotion()
  return (
    <main className="initialization-screen" role="status" aria-live="polite" aria-busy="true">
      <div className="initialization-pattern" aria-hidden="true"/>
      <div className="initialization-content">
        <div className="initialization-mark">
          <motion.svg viewBox="0 0 64 64" role="img" aria-label="BizGrowth AI">
            <motion.path
              d="M32 6 36.5 26.5 57 32 36.5 36.5 32 58 27.5 36.5 7 32 27.5 26.5Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinejoin="round"
              initial={reduceMotion ? false : { pathLength: 0, opacity: .35 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: reduceMotion ? 0 : 1.1, ease: 'easeInOut' }}
            />
            <motion.circle
              cx="32" cy="32" r="3.5"
              fill="currentColor"
              initial={{ scale: .2, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: .45, duration: .35 }}
            />
            <motion.g
              animate={reduceMotion ? { rotate: 0 } : { rotate: 360 }}
              transition={{ duration: reduceMotion ? 0 : 9, ease: 'linear', repeat: reduceMotion ? 0 : Infinity }}
              style={{ transformOrigin: '32px 32px' }}
            >
              <circle cx="32" cy="3.5" r="2" fill="var(--secondary-accent)"/>
            </motion.g>
          </motion.svg>
        </div>
        <p className="initialization-brand">BizGrowth <span>AI</span></p>
        <h1>Preparing your workspace</h1>
        <p className="initialization-detail">Verifying access and loading your business profile</p>
        <div className="initialization-track" aria-hidden="true"><motion.span animate={reduceMotion ? { x: 0 } : { x: ['-110%', '250%'] }} transition={{ duration: reduceMotion ? 0 : 1.5, ease: 'easeInOut', repeat: reduceMotion ? 0 : Infinity }}/></div>
      </div>
    </main>
  )
}

export function StartupError({ message, onRetry }) {
  return (
    <main className="initialization-screen startup-error">
      <div className="initialization-content">
        <div className="initialization-error-icon"><AlertCircle size={23}/></div>
        <h1>We couldn’t reach your workspace</h1>
        <p className="initialization-detail">{message}</p>
        <button className="primary" onClick={onRetry}>Retry connection</button>
      </div>
    </main>
  )
}

export function EmptyState({ icon: Icon = Sparkles, title, description, action, to, onAction, compact = false }) {
  return (
    <section className={`empty-state ${compact ? 'empty-state-compact' : ''}`} aria-live="polite">
      <span className="empty-state-icon"><Icon size={22}/></span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {action && (to
        ? <Link className="secondary" to={to}>{action}</Link>
        : <button className="secondary" onClick={onAction}>{action}</button>)}
    </section>
  )
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <section className="error-state" role="alert">
      <AlertCircle size={23}/>
      <h2>{title}</h2>
      <p>{message}</p>
      {onRetry && <button className="secondary" onClick={onRetry}>Try again</button>}
    </section>
  )
}
