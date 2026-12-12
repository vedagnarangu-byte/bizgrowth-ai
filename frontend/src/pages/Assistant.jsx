import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, Bot, RefreshCw, Send, Sparkles } from 'lucide-react'
import { api } from '../api'

const initialMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hello! Ask me about profitability, sales performance, inventory or customer retention. I will use your authorized workspace data.',
}

function formatMetric(name, value) {
  if (value == null) return 'Unavailable'
  if (typeof value !== 'number') return String(value)
  if (name.includes('margin') || name.includes('growth') || name.includes('rate')) return `${value.toFixed(2)}%`
  if (['revenue', 'expenses', 'profit'].some(metric => name.includes(metric))) return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  return value.toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

export default function Assistant() {
  const [messages, setMessages] = useState([initialMessage])
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [messages, busy, reduceMotion])

  const ask = text => {
    setQuestion(text)
    requestAnimationFrame(() => document.querySelector('.chat-input input')?.focus())
  }

  const requestAnswer = async (text, replaceId = null, attempt = 1, priorQuestions = []) => {
    if (busy) return
    setBusy(true)
    try {
      const response = await api('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ question: text, history: priorQuestions }),
      })
      const message = {
        id: replaceId || crypto.randomUUID(),
        role: 'assistant',
        text: response.answer,
        source: response.source,
        status: response.status,
        period: response.reporting_period,
        metrics: response.supporting_metrics,
        analysis: response.analysis,
      }
      setMessages(current => replaceId ? current.map(item => item.id === replaceId ? message : item) : [...current, message])
    } catch (reason) {
      const message = {
        id: replaceId || crypto.randomUUID(),
        role: 'assistant',
        text: reason.message,
        error: true,
        retryQuestion: text,
        retryHistory: priorQuestions,
        attempts: attempt,
      }
      setMessages(current => replaceId ? current.map(item => item.id === replaceId ? message : item) : [...current, message])
    } finally {
      setBusy(false)
    }
  }

  const send = async event => {
    event.preventDefault()
    const text = question.trim()
    if (busy || !text) return
    const priorQuestions = messages.filter(message => message.role === 'user').map(message => message.text).slice(-4)
    setMessages(current => [...current, { id: crypto.randomUUID(), role: 'user', text }])
    setQuestion('')
    await requestAnswer(text, null, 1, priorQuestions)
  }

  const retry = message => requestAnswer(message.retryQuestion, message.id, message.attempts + 1, message.retryHistory || [])

  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow">AI workspace</span><h1>Business assistant</h1><p>Ask contextual questions grounded in your uploaded data.</p></div></div>
      <section className="chat-panel">
        <div className="chat-head">
          <div className="ai-avatar-wrap"><div className={`ai-orb ${busy ? 'ai-orb-active' : ''}`}><Bot size={19}/></div></div>
          <div><strong>BizGrowth Advisor</strong><span><i/>Workspace data connected</span></div>
          <span className="chat-security">Private workspace</span>
        </div>
        <div className="chat-messages">
          <AnimatePresence initial={false}>
            {messages.map(message => <motion.div className={`chat-message ${message.role}`} key={message.id} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .2 }}>
              <article className={`chat-bubble ${message.error ? 'chat-bubble-error' : ''}`}>
                {message.role === 'assistant' && !message.error && <Sparkles size={15}/>}
                <div className="chat-response-copy">{message.text.split(' | ').map((part, index) => <p key={`${message.id}-${index}`}>{part}</p>)}</div>
                {message.error && <button className="chat-retry" onClick={() => retry(message)} disabled={busy || message.attempts >= 3}><RefreshCw size={13}/>{message.attempts >= 3 ? 'Retry limit reached' : `Retry request · ${3 - message.attempts} left`}</button>}
                {message.source && <small>{message.source} · {message.period?.start} to {message.period?.end}{message.status ? ` · ${message.status}` : ''}</small>}
                {message.metrics && <details className="ai-evidence"><summary>Supporting metrics</summary><dl>{Object.entries(message.metrics).map(([name, value]) => <div key={name}><dt>{name.replaceAll('_', ' ')}</dt><dd>{formatMetric(name, value)}</dd></div>)}</dl></details>}
                {message.analysis && <details className="ai-reasoning"><summary>Possible factors and next steps</summary>
                  <p className="ai-hypothesis-label">Possible factors to investigate · hypotheses, not verified causes</p>
                  <ul>{message.analysis.possible_factors.map((item, index) => <li key={`factor-${index}`}>{item}</li>)}</ul>
                  <p className="ai-hypothesis-label">Suggested next steps</p>
                  <ul>{message.analysis.suggested_actions.map((item, index) => <li key={`action-${index}`}>{item}</li>)}</ul>
                  <small>Analysis tools: {message.analysis.tools_used.join(', ')}. {message.analysis.limitations}</small>
                  {message.analysis.follow_up_questions.length > 0 && <div className="ai-follow-ups"><span>Continue exploring</span>{message.analysis.follow_up_questions.map((item, index) => <button key={`follow-${index}`} type="button" onClick={() => ask(item)}>{item}</button>)}</div>}
                </details>}
              </article>
            </motion.div>)}
          </AnimatePresence>
          {busy && <motion.div className="chat-message assistant" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}><div className="chat-bubble response-pending"><span className="ai-waveform" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <i key={index}/>)}</span><span className="ai-processing-label">Analyzing verified workspace data…</span></div></motion.div>}
          <div ref={endRef}/>
        </div>
        {messages.length === 1 && <div className="prompt-suggestions"><span>TRY ASKING</span>{['Why is my profit decreasing?', 'Which products need restocking?', 'Which products are performing well?'].map(text => <button key={text} onClick={() => ask(text)}>{text}<ArrowUpRight size={13}/></button>)}</div>}
        <form className="chat-input" onSubmit={send}><input aria-label="Ask about your business" value={question} onChange={event => setQuestion(event.target.value)} placeholder="Ask a question about your business…"/><button aria-label="Send message" disabled={busy || !question.trim()}><Send size={17}/></button></form>
      </section>
    </div>
  )
}
