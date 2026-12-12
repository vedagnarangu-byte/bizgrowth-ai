import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Routes, Route, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Database, TrendingUp, Landmark, Package, Users, Bot,
  Lightbulb, ClipboardCheck, FileText, Settings, LogOut, Menu, Bell, Sparkles, Compass,
  Sun, Moon, Command, Search, ArrowUpRight, RefreshCw
} from 'lucide-react'
import { api } from './api'
import { AppInitialization, PageSkeleton, StartupError } from './components/Loading'
import { useTheme } from './theme'
import Auth from './pages/Auth'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Landing = lazy(() => import('./pages/Landing'))
const ProjectOverview = lazy(() => import('./pages/ProjectOverview'))
const GuidedTour = lazy(() => import('./pages/GuidedTour'))
const DataManagement = lazy(() => import('./pages/DataManagement'))
const Analytics = lazy(() => import('./pages/Analytics'))
const Assistant = lazy(() => import('./pages/Assistant'))
const Recommendations = lazy(() => import('./pages/Recommendations'))
const Actions = lazy(() => import('./pages/Actions'))
const Reports = lazy(() => import('./pages/Reports'))
const SettingsPage = lazy(() => import('./pages/Settings'))

const nav = [
  ['Overview', '/', LayoutDashboard],
  ['Guided tour', '/tour', Compass],
  ['Data Management', '/data', Database],
  ['Sales Analytics', '/sales', TrendingUp],
  ['Financial Analytics', '/finance', Landmark],
  ['Inventory Analytics', '/inventory', Package],
  ['Customer Analytics', '/customers', Users],
  ['AI Assistant', '/assistant', Bot],
  ['Growth Recommendations', '/recommendations', Lightbulb],
  ['Action Plans', '/actions', ClipboardCheck],
  ['Reports', '/reports', FileText],
  ['Settings', '/settings', Settings],
]

function AsyncPage({ children, kind = 'analytics', label }) {
  return <Suspense fallback={<PageSkeleton kind={kind} label={label}/>}>{children}</Suspense>
}

function getRecentPages() {
  try {
    const stored = JSON.parse(localStorage.getItem('bizgrowth_recent_pages') || '[]')
    return Array.isArray(stored) ? stored.filter(path => nav.some(([, route]) => route === path)) : []
  }
  catch { return [] }
}

function Shell({ profile, onProfileChange }) {
  const [open, setOpen] = useState(false)
  const [profileMenu, setProfileMenu] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [alertsLoading, setAlertsLoading] = useState(false)
  const [alertsError, setAlertsError] = useState('')
  const [commandOpen, setCommandOpen] = useState(false)
  const [alerts, setAlerts] = useState([])
  const [recentPages, setRecentPages] = useState(getRecentPages)
  const [user, setUser] = useState(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { resolved, setPreference } = useTheme()
  useEffect(() => {
    try { setUser(JSON.parse(localStorage.getItem('bizgrowth_user') || 'null')) } catch {}
  }, [])
  useEffect(() => {
    const current = nav.find(([, path]) => path === location.pathname)
    if (!current) return
    const updated = [current[1], ...getRecentPages().filter(path => path !== current[1])].slice(0, 5)
    localStorage.setItem('bizgrowth_recent_pages', JSON.stringify(updated))
    setRecentPages(updated)
  }, [location.pathname])
  useEffect(() => {
    setOpen(false)
    setProfileMenu(false)
    setAlertsOpen(false)
  }, [location.pathname])
  useEffect(() => {
    const onKeyDown = event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen(value => !value)
      }
      if (event.key === 'Escape') {
        setCommandOpen(false)
        setProfileMenu(false)
        setAlertsOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  const logout = () => {
    localStorage.removeItem('bizgrowth_token')
    localStorage.removeItem('bizgrowth_user')
    window.location.assign('/login')
  }
  const loadAlerts = async () => {
    setAlertsLoading(true)
    setAlertsError('')
    try {
      const result = await api('/api/alerts')
      setAlerts(result.alerts || [])
    } catch (error) {
      setAlertsError(error.message)
    } finally {
      setAlertsLoading(false)
    }
  }
  const toggleAlerts = () => {
    const next = !alertsOpen
    setAlertsOpen(next)
    if (next) loadAlerts()
  }
  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand"><div className="brand-mark"><Sparkles size={18}/></div><span>BizGrowth <b>AI</b></span></div>
        <div className="sidebar-caption">BUSINESS INTELLIGENCE</div>
        <nav id="primary-navigation">
          <div className="nav-caption">WORKSPACE</div>
          {nav.map(([label, path, Icon]) => (
            <NavLink key={path} to={path} end={path === '/'} onClick={() => setOpen(false)} className={({isActive}) => isActive ? 'active' : ''}>
              {({ isActive }) => <>
                {isActive && <motion.span className="nav-active-indicator" layoutId="active-nav" transition={{ type: 'spring', stiffness: 430, damping: 34 }}/>}
                <motion.span className="nav-icon" whileHover={{scale:1.08}}><Icon size={17}/></motion.span><span>{label}</span>
                {path === '/assistant' && <span className="nav-shortcut"><Command size={11}/></span>}
              </>}
            </NavLink>
          ))}
        </nav>
        <div className="workspace-card">
          <div className="workspace-dot"/>
          <div><small>Workspace</small><strong>{profile?.name || 'Business'}</strong></div>
          <ArrowUpRight size={14} className="workspace-arrow"/>
        </div>
      </aside>
      <AnimatePresence>{open && <motion.button className="overlay" aria-label="Close navigation" onClick={() => setOpen(false)} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}/>}</AnimatePresence>
      <main>
        <header className="topbar">
          <button className="icon-button menu" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="primary-navigation" onClick={() => setOpen(value => !value)}><Menu size={20}/></button>
          <div className="topbar-context"><span className="context-mark"><Sparkles size={14}/></span><div><strong>{profile?.name || 'Business workspace'}</strong><small>{profile?.demo_mode ? <span className="demo-topbar-label">Fictional demo data</span> : 'Growth intelligence workspace'}</small></div></div>
          <button className="command-trigger" onClick={() => setCommandOpen(true)}><Search size={15}/><span>Jump to…</span><kbd>Ctrl K</kbd></button>
          <div className="alert-menu-wrap">
            <button className="icon-button alert-trigger" onClick={toggleAlerts} aria-label={`View business alerts${alerts.length ? `, ${alerts.length} active` : ''}`} aria-expanded={alertsOpen}><Bell size={18}/>{alerts.length > 0 && <i/>}</button>
            <AnimatePresence>{alertsOpen && <motion.div className="alert-popover" role="dialog" aria-label="Business alerts" initial={{opacity:0,y:-6,scale:.98}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:-6,scale:.98}} transition={{duration:.16}}><div className="popover-title"><strong>Business alerts</strong><button className="popover-refresh" onClick={loadAlerts} disabled={alertsLoading} aria-label="Refresh business alerts">{alertsLoading?<RefreshCw className="spin" size={14}/>:<RefreshCw size={14}/>}</button></div>{alertsLoading?<p role="status">Loading current alerts…</p>:alertsError?<div className="popover-error" role="alert"><small>{alertsError}</small><button onClick={loadAlerts}>Retry</button></div>:alerts.length ? alerts.slice(0,5).map((a,i)=><motion.div className="popover-alert" key={`${a.area}-${a.metric}-${i}`} initial={{opacity:0,x:5}} animate={{opacity:1,x:0}} transition={{delay:i*.035}}><span className={`alert-dot ${a.severity.toLowerCase()}`}/><div><b>{a.area} · {a.metric}</b><small>{a.message}</small></div></motion.div>) : <p>No active alerts for this workspace.</p>}</motion.div>}</AnimatePresence>
          </div>
          <button className="icon-button theme-toggle" aria-label={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} mode`} onClick={() => setPreference(resolved === 'dark' ? 'light' : 'dark')}><AnimatePresence mode="wait" initial={false}><motion.span key={resolved} initial={{opacity:0,rotate:-45,scale:.75}} animate={{opacity:1,rotate:0,scale:1}} exit={{opacity:0,rotate:45,scale:.75}} transition={{duration:.18}}>{resolved === 'dark' ? <Sun size={18}/> : <Moon size={18}/>}</motion.span></AnimatePresence></button>
          <div className="profile-menu-wrap">
            <button className="avatar" onClick={() => setProfileMenu(!profileMenu)} aria-label="Open profile menu">
              {user?.name?.[0] || profile?.name?.[0] || 'U'}
            </button>
            <AnimatePresence>{profileMenu && <motion.div className="profile-menu" initial={{opacity:0,y:-5,scale:.98}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:-5,scale:.98}} transition={{duration:.16}}>
              <strong>{user?.name || 'Business user'}</strong>
              <span>{user?.role || 'Member'} · {profile?.name}</span>
              <button onClick={() => { setProfileMenu(false); navigate('/settings') }}>Account settings</button>
              <button className="logout-option" onClick={logout}><LogOut size={15}/>Sign out</button>
            </motion.div>}</AnimatePresence>
          </div>
        </header>
        <div className="content">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div className="route-transition" key={location.pathname} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:.2,ease:'easeOut'}}>
              <Routes location={location}>
                <Route path="/about" element={<AsyncPage kind="analytics" label="Opening project overview"><ProjectOverview/></AsyncPage>}/>
                <Route path="/tour" element={<AsyncPage kind="analytics" label="Opening guided product tour"><GuidedTour/></AsyncPage>}/>
                <Route path="/" element={<AsyncPage kind="dashboard" label="Loading dashboard"><Dashboard/></AsyncPage>}/>
                <Route path="/data" element={<AsyncPage kind="table" label="Opening data management"><DataManagement/></AsyncPage>}/>
                <Route path="/sales" element={<AsyncPage kind="analytics" label="Loading sales analytics"><Analytics type="sales"/></AsyncPage>}/>
                <Route path="/finance" element={<AsyncPage kind="analytics" label="Loading financial analytics"><Analytics type="finance"/></AsyncPage>}/>
                <Route path="/inventory" element={<AsyncPage kind="analytics" label="Loading inventory analytics"><Analytics type="inventory"/></AsyncPage>}/>
                <Route path="/customers" element={<AsyncPage kind="analytics" label="Loading customer analytics"><Analytics type="customers"/></AsyncPage>}/>
                <Route path="/assistant" element={<AsyncPage kind="analytics" label="Opening the business assistant"><Assistant/></AsyncPage>}/>
                <Route path="/recommendations" element={<AsyncPage kind="recommendations" label="Loading recommendations"><Recommendations/></AsyncPage>}/>
                <Route path="/actions" element={<AsyncPage kind="actions" label="Loading action plans"><Actions/></AsyncPage>}/>
                <Route path="/reports" element={<AsyncPage kind="reports" label="Opening reports"><Reports/></AsyncPage>}/>
                <Route path="/settings" element={<AsyncPage kind="analytics" label="Loading workspace settings"><SettingsPage onProfileChange={onProfileChange}/></AsyncPage>}/>
              </Routes>
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} navigate={navigate} recentPages={recentPages}/>
    </div>
  )
}

function CommandPalette({open,onClose,navigate,recentPages}){
  const [query,setQuery]=useState('')
  const [selectedIndex,setSelectedIndex]=useState(0)
  const inputRef=useRef(null)
  const recentOptions=useMemo(()=>query?[]:recentPages.map(path=>nav.find(([,itemPath])=>itemPath===path)).filter(Boolean),[query,recentPages])
  const options=useMemo(()=>{
    const matches=nav.filter(([label])=>label.toLowerCase().includes(query.toLowerCase()))
    if(query)return matches
    return [...recentOptions,...matches.filter(([,path])=>!recentPages.includes(path))]
  },[query,recentOptions,recentPages])
  const remainingOptions=query?options:options.slice(recentOptions.length)
  const renderOptions=(items,offset=0)=>items.map(([label,path,Icon],index)=><button type="button" role="option" aria-selected={selectedIndex===offset+index} className={recentOptions.some(([,recentPath])=>recentPath===path)?'recent-option':''} key={path} onMouseEnter={()=>setSelectedIndex(offset+index)} onClick={()=>selectOption([label,path,Icon])}><Icon size={17}/><span>{label}</span>{offset+index===selectedIndex&&<kbd>↵</kbd>}</button>)
  useEffect(()=>{if(open){setQuery('');setSelectedIndex(0);requestAnimationFrame(()=>inputRef.current?.focus())}},[open])
  useEffect(()=>setSelectedIndex(0),[query])
  useEffect(()=>{if(open)document.querySelector('[role="option"][aria-selected="true"]')?.scrollIntoView({block:'nearest'})},[open,selectedIndex])
  const selectOption=option=>{navigate(option[1]);onClose()}
  return <AnimatePresence>{open&&<motion.div className="command-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}>
    <motion.div className="command-palette" role="dialog" aria-modal="true" aria-label="Navigate to a page" initial={{opacity:0,y:-12,scale:.98}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:-8,scale:.98}} transition={{duration:.18}}>
      <div className="command-input-wrap"><Search size={18}/><input ref={inputRef} value={query} aria-controls="command-options" onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='ArrowDown'&&options.length){e.preventDefault();setSelectedIndex(index=>(index+1)%options.length)}else if(e.key==='ArrowUp'&&options.length){e.preventDefault();setSelectedIndex(index=>(index-1+options.length)%options.length)}else if(e.key==='Enter'&&options[selectedIndex])selectOption(options[selectedIndex])}} placeholder="Search pages and workspaces…"/><kbd>ESC</kbd></div>
      <div className="command-results" id="command-options" role="listbox" aria-label="Pages">
        {!query&&recentOptions.length>0&&<><div className="command-label" role="presentation">RECENTLY VISITED</div>{renderOptions(recentOptions)}</>}
        {!query&&remainingOptions.length>0&&recentOptions.length>0&&<div className="command-label command-divider" role="presentation">ALL PAGES</div>}
        {query&&<div className="command-label" role="presentation">SEARCH RESULTS</div>}
        {renderOptions(remainingOptions,recentOptions.length)}
        {!options.length&&<p>No pages match “{query}”.</p>}
      </div>
      <div className="command-footer"><span>Move through BizGrowth AI</span><span><kbd>Ctrl</kbd> + <kbd>K</kbd> to open</span></div>
    </motion.div>
  </motion.div>}</AnimatePresence>
}

export default function App() {
  const [profile, setProfile] = useState(null)
  const [initializing, setInitializing] = useState(() => Boolean(localStorage.getItem('bizgrowth_token')))
  const [startupError, setStartupError] = useState('')
  const location = useLocation()
  useEffect(() => {
    const title = location.pathname === '/' && !localStorage.getItem('bizgrowth_token')
      ? 'Business growth decisions, with evidence'
      : location.pathname === '/about'
        ? 'Project overview'
        : location.pathname === '/tour'
          ? 'Guided product tour'
          : nav.find(([, path]) => path === location.pathname)?.[0] || 'Business workspace'
    document.title = `${title} | BizGrowth AI`
  }, [location.pathname])
  const initialize = useCallback(async () => {
    if (!localStorage.getItem('bizgrowth_token')) {
      setInitializing(false)
      setStartupError('')
      setProfile(null)
      return
    }
    setInitializing(true)
    setStartupError('')
    try {
      setProfile(await api('/api/business/profile'))
    } catch (error) {
      if (error.status === 401) {
        localStorage.removeItem('bizgrowth_token')
        localStorage.removeItem('bizgrowth_user')
        setProfile(null)
      } else {
        setStartupError(error.message)
      }
    } finally {
      setInitializing(false)
    }
  }, [])
  useEffect(() => { initialize() }, [initialize])
  const token = localStorage.getItem('bizgrowth_token')
  const content = initializing
    ? <motion.div key="initialization" className="app-enter-transition" initial={{opacity:1}} exit={{opacity:0}} transition={{duration:.18}}><AppInitialization/></motion.div>
    : startupError
      ? <motion.div key="startup-error" className="app-enter-transition" initial={{opacity:0}} animate={{opacity:1}}><StartupError message={startupError} onRetry={initialize}/></motion.div>
      : <motion.div key="application" className="app-enter-transition" initial={{opacity:0}} animate={{opacity:1}} transition={{duration:.22}}><Routes>
        <Route path="/about" element={<AsyncPage kind="analytics" label="Opening project overview"><ProjectOverview/></AsyncPage>}/>
        <Route path="/tour" element={<AsyncPage kind="analytics" label="Opening guided product tour"><GuidedTour/></AsyncPage>}/>
        {token ? <>
          <Route path="/login" element={<Navigate to="/" replace/>}/>
          <Route path="/*" element={<Shell profile={profile} onProfileChange={setProfile}/>}/>
        </> : <>
          <Route path="/" element={<AsyncPage kind="analytics" label="Opening BizGrowth AI"><Landing/></AsyncPage>}/>
          <Route path="/login" element={<Auth/>}/>
          <Route path="*" element={<Navigate to="/" replace/>}/>
        </>}
      </Routes></motion.div>
  return (
    <AnimatePresence mode="wait" initial={false}>{content}</AnimatePresence>
  )
}
