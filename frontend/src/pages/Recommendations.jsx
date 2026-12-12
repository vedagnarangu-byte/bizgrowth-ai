import React,{useEffect,useState} from 'react'
import {motion} from 'motion/react'
import {Sparkles,RefreshCw,Plus,TriangleAlert,Lightbulb} from 'lucide-react'
import {api} from '../api'
import {useToast} from '../toast'
import {EmptyState,ErrorState,PageSkeleton} from '../components/Loading'

export default function Recommendations(){
 const [items,setItems]=useState([]),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('')
 const toast=useToast()
 const load=async(showSkeleton=true)=>{if(showSkeleton)setLoading(true);setError('');try{setItems(await api('/api/recommendations'))}catch(e){setError(e.message)}finally{if(showSkeleton)setLoading(false)}}
 useEffect(()=>{load()},[])
 const generate=async()=>{setBusy(true);setError('');try{const r=await api('/api/recommendations/generate',{method:'POST'});setItems(r.recommendations);setStatus(r.ai_status)}catch(e){setError(e.message)}finally{setBusy(false)}}
 const create=async rec=>{try{await api('/api/actions',{method:'POST',body:JSON.stringify({recommendation_id:rec.id})});toast('Proposed action plan created.')}catch(e){setError(e.message);toast(e.message,'error')}}
 return <div><div className="page-heading"><div><span className="eyebrow">Decision support</span><h1>Growth recommendations</h1><p>Verified metrics with actionable corrective steps.</p></div><button className="primary" onClick={generate} disabled={busy}><RefreshCw size={16} className={busy?'spin':''}/>{busy?'Analyzing...':'Generate recommendations'}</button></div>
 {status&&<div className="quality-note">{status}</div>}
 {loading?<PageSkeleton kind="recommendations" label="Loading growth recommendations"/>:error&&!items.length?<ErrorState title="Unable to load recommendations" message={error} onRetry={()=>load()}/>:items.length?<>
  {error&&<div className="error-banner" role="alert"><TriangleAlert size={16}/>{error}</div>}
  <motion.div className="recommendation-grid" initial="hidden" animate="visible" variants={{visible:{transition:{staggerChildren:.08}}}}>{items.map((r,index)=><motion.article className="recommendation-card" key={r.id} variants={{hidden:{opacity:0,y:12},visible:{opacity:1,y:0}}} whileHover={{y:-3}}><div className="recommendation-top"><span className={`priority ${r.priority.toLowerCase()}`}>{r.priority} priority</span><span className="source">{r.source}</span></div><h3>{r.title}</h3><p>{r.description}</p><details className="evidence"><summary>Supporting evidence · {r.supporting_metrics?.length||0}</summary><div className="evidence-content">{r.supporting_metrics?.length?r.supporting_metrics.map((metric,i)=><span key={`${index}-${i}`}>{metric}</span>):<small>Evidence was not provided for this recommendation.</small>}</div></details>{r.explanation&&<details className="recommendation-explanation"><summary>How to interpret this recommendation</summary><p><b>Period:</b> {r.explanation.reporting_period.start} to {r.explanation.reporting_period.end}</p><p><b>Possible factors:</b> {r.explanation.possible_factors.join(' ')}</p><p><b>Qualitative intent:</b> {r.explanation.expected_impact}</p><p><b>Limitations:</b> {r.explanation.limitations}</p><ul>{r.explanation.next_steps.map((step,i)=><li key={`${r.id}-step-${i}`}>{step}</li>)}</ul></details>}<div className="suggested"><strong>Recommended action</strong><p>{r.suggested_action}</p></div><button className="secondary" onClick={()=>create(r)}><Plus size={16}/>Create proposed action</button></motion.article>)}</motion.div>
 </>:<EmptyState icon={Lightbulb} title="No recommendations yet" description="Generate recommendations from your current workspace metrics and detected risks. The server will use rule-based recommendations if its AI service is unavailable."/>}</div>
}
