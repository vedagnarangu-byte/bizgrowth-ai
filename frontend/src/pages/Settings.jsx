import React,{useEffect,useState} from 'react'
import {motion} from 'motion/react'
import {api} from '../api'
import {Building2,Database,ShieldCheck,Sun,Moon,Monitor} from 'lucide-react'
import {useTheme} from '../theme'
import {useToast} from '../toast'
import {ErrorState,PageSkeleton} from '../components/Loading'

export default function SettingsPage({onProfileChange}){
 const [profile,setProfile]=useState(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[requestId,setRequestId]=useState(0),[message,setMessage]=useState(''),[error,setError]=useState(''),[loadError,setLoadError]=useState('')
 const {preference,setPreference}=useTheme()
 const toast=useToast()
 useEffect(()=>{
  const controller=new AbortController()
  setLoading(true);setLoadError('')
  api('/api/business/profile',{signal:controller.signal}).then(data=>setProfile(data)).catch(e=>{if(e.name!=='AbortError')setLoadError(e.message)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
  return ()=>controller.abort()
 },[requestId])
 const save=async e=>{
  e.preventDefault();setBusy(true);setError('');setMessage('')
  const form=new FormData(e.currentTarget)
  try{const updated=await api('/api/business/profile',{method:'PUT',body:JSON.stringify(Object.fromEntries(form))});setProfile(updated);onProfileChange?.(updated);setMessage('Workspace settings saved.');toast('Workspace settings saved.')}catch(e){setError(e.message);toast(e.message,'error')}finally{setBusy(false)}
 }
 const demo=async()=>{setBusy(true);setError('');try{await api('/api/demo/load',{method:'POST'});const updated=await api('/api/business/profile');setProfile(updated);onProfileChange?.(updated);setMessage('Fictional demo data loaded successfully.');toast('Fictional demo data loaded successfully.')}catch(e){setError(e.message);toast(e.message,'error')}finally{setBusy(false)}}
 if(loading)return <PageSkeleton kind="analytics" label="Loading workspace settings"/>
 if(loadError&&!profile)return <ErrorState title="Unable to load workspace settings" message={loadError} onRetry={()=>setRequestId(id=>id+1)}/>
 if(!profile)return null
 return <div><div className="page-heading"><div><span className="eyebrow">Administration</span><h1>Workspace settings</h1><p>Business profile and demo environment controls.</p></div></div>
 {message&&<div className="success-banner"><ShieldCheck size={16}/>{message}</div>}{error&&<div className="error-banner">{error}</div>}
 <div className="settings-grid"><motion.section className="panel" layout><div className="panel-head"><div className="panel-title-icon"><Sun/><div><h3>Appearance</h3><p>Choose your preferred color mode</p></div></div></div><div className="theme-options">{[['light','Light',Sun],['dark','Dark',Moon],['system','System',Monitor]].map(([key,label,Icon])=><button type="button" key={key} className={preference===key?'selected':''} onClick={()=>setPreference(key)}><Icon size={18}/><span><b>{label}</b><small>{key==='system'?'Match your device':`Use ${key} appearance`}</small></span><i/></button>)}</div></motion.section><section className="panel"><div className="panel-head"><div className="panel-title-icon"><Building2/><div><h3>Business profile</h3><p>Organization information</p></div></div></div><form className="settings-form" onSubmit={save}><label>Business name<input name="name" defaultValue={profile.name}/></label><label>Industry<input name="industry" defaultValue={profile.industry}/></label><label>Business size<select name="business_size" defaultValue={profile.business_size}><option>Micro</option><option>Small</option><option>Medium</option></select></label><div className="info-row"><span>Currency</span><strong>INR</strong></div><button className="primary" disabled={busy}>Save changes</button></form></section>
 <section className="panel"><div className="panel-head"><div className="panel-title-icon"><Database/><div><h3>Demo workspace</h3><p>Fictional, clearly marked sample data</p></div></div></div><div className="demo-box"><span className={`demo-status ${profile.demo_mode?'active':''}`}>{profile.demo_mode?'Demo mode active':'Real or no data mode'}</span><p>Load realistic sales, expenses, inventory and customer records for a complete walkthrough.</p><ul><li>Six months of sales and expense history with revenue growth and falling recorded profit</li><li>Low-stock and excess-inventory scenarios</li><li>Repeat customer activity, recommendations and approval-stage actions</li></ul><button className="secondary" onClick={demo} disabled={busy}>Load fictional demo data</button></div></section></div></div>
}
