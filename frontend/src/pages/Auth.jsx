import React, { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { Sparkles, Eye, EyeOff } from 'lucide-react'
import { api } from '../api'
import { startDemoSession } from '../demo'

export default function Auth() {
  const [mode, setMode] = useState('login')
  const [show, setShow] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const strength = [password.length >= 8, /[A-Z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password)].filter(Boolean).length
  const strengthLabel = ['Add a password to see its strength', 'Weak', 'Fair', 'Good', 'Strong'][strength]
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('')
    const form = new FormData(e.currentTarget)
    const body = Object.fromEntries(form)
    try {
      await api('/api/health')
      const data = await api(mode === 'login' ? '/api/auth/login' : '/api/auth/register', {
        method: 'POST', body: JSON.stringify(body)
      })
      localStorage.setItem('bizgrowth_token', data.token)
      localStorage.setItem('bizgrowth_user', JSON.stringify(data.user))
      window.location.assign('/')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const launchDemo = async () => {
    setBusy(true)
    setError('')
    try {
      await startDemoSession()
      window.location.assign('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <motion.div className="auth-page" initial={{opacity:0}} animate={{opacity:1} } transition={{duration:.3}}>
      <motion.section className="auth-visual" initial={{x:-20,opacity:0}} animate={{x:0,opacity:1}} transition={{duration:.45}}>
        <Link className="auth-brand" to="/"><div className="brand-mark"><Sparkles size={20}/></div><span>BizGrowth <b>AI</b></span></Link>
        <div className="auth-copy"><span className="eyebrow">Intelligent growth decisions</span><h1>Turn business data into your next best move.</h1><p>One workspace for performance, risk detection and evidence-backed growth recommendations.</p></div>
        <div className="auth-orb orb-one"/><div className="auth-orb orb-two"/>
      </motion.section>
      <section className="auth-form-wrap">
        <motion.form layout className="auth-form" onSubmit={submit} initial={{y:12,opacity:0}} animate={{y:0,opacity:1}} transition={{duration:.35,delay:.08}}>
          <div className="auth-tabs" role="tablist" aria-label="Account access">
            {mode === 'login' && <motion.span className="auth-tab-indicator" layoutId="auth-tab-indicator" transition={{type:'spring',stiffness:420,damping:34}}/>}
            <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Sign in</button>
            <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Create account</button>
            {mode === 'register' && <motion.span className="auth-tab-indicator auth-tab-register" layoutId="auth-tab-indicator" transition={{type:'spring',stiffness:420,damping:34}}/>}
          </div>
          <h2>{mode === 'login' ? 'Welcome back' : 'Create your workspace'}</h2>
          <p>{mode === 'login' ? 'Sign in to continue to your business dashboard.' : 'Start with a secure, isolated business workspace.'}</p>
          <AnimatePresence>{error && <motion.div className="error-banner" role="alert" initial={{opacity:0,y:-4}} animate={{opacity:1,y:0}} exit={{opacity:0}}>{error}</motion.div>}</AnimatePresence>
          <AnimatePresence initial={false}><motion.div className="auth-register-fields" key={mode} initial={{opacity:0,y:mode==='register'?5:-5}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-4}} transition={{duration:.16}}>
          {mode === 'register' && <>
            <label>Full name<input name="name" required placeholder="Your name"/></label>
            <label>Business name<input name="business_name" required placeholder="Acme Retail"/></label>
            <label>Industry<input name="industry" required placeholder="Retail"/></label>
            <label>Business size<select name="business_size"><option>Micro</option><option>Small</option><option>Medium</option></select></label>
            <input type="hidden" name="role" value="Owner"/>
          </>}
          </motion.div></AnimatePresence>
          <label>Email address<input name="email" type="email" required placeholder="you@company.com"/></label>
          <label>Password<div className="password"><input name="password" type={show ? 'text' : 'password'} value={password} onChange={event=>setPassword(event.target.value)} required minLength={8} placeholder="Minimum 8 characters"/><button type="button" aria-label={show?'Hide password':'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>{mode==='register'&&<div className="password-strength" aria-live="polite"><div className="password-strength-bars" aria-hidden="true">{Array.from({length:4},(_,index)=><i key={index} className={index<strength?`strength-${strength}`:''}/>)}</div><small>{strengthLabel}</small></div>}</label>
          <button className="primary full" disabled={busy}>{busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create workspace'}</button>
          {mode === 'login' && <button type="button" className="demo-login full" onClick={launchDemo} disabled={busy}>{busy ? 'Preparing a private demo…' : 'Explore a private demo'}</button>}
          <p className="auth-public-link"><Link to="/about">How BizGrowth AI works</Link></p>
        </motion.form>
      </section>
    </motion.div>
  )
}
