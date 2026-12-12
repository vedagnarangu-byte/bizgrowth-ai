import React,{useState} from 'react'
import {motion} from 'motion/react'
import {FileText,Download,Table,LoaderCircle} from 'lucide-react'
import {API} from '../api'
import {useToast} from '../toast'

export default function Reports(){
 const [busy,setBusy]=useState('')
 const toast=useToast()
 const download=async format=>{
  setBusy(format)
  try{
   const token=localStorage.getItem('bizgrowth_token')
   const res=await fetch(`${API}/api/reports/download?format=${format}`,{headers:{Authorization:`Bearer ${token}`}})
   if(!res.ok){const payload=res.headers.get('content-type')?.includes('application/json')?await res.json():null;const detail=payload?.detail;throw new Error((typeof detail==='object'?detail.message:detail)||'Report download failed. Please retry.')}
   const blob=await res.blob();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`bizgrowth-report.${format==='csv'?'csv':'pdf'}`;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);toast(`${format.toUpperCase()} report downloaded.`)
  }catch(error){toast(error.message,'error')}finally{setBusy('')}
 }
 return <div><div className="page-heading"><div><span className="eyebrow">Reporting</span><h1>Business reports</h1><p>Backend-calculated metrics, alerts and performance summaries.</p></div></div>
 <div className="report-grid"><motion.section className="report-card" whileHover={{y:-2}}><div className="report-icon pdf"><FileText/></div><div><h3>PDF performance report</h3><p>Executive-ready metrics and detected risks.</p></div><button className="primary" disabled={busy==='pdf'} onClick={()=>download('pdf')} aria-busy={busy==='pdf'}>{busy==='pdf'?<LoaderCircle className="report-busy-icon" size={16}/>:<Download size={16}/>}<span>{busy==='pdf'?'Generating from verified metrics…':'Download PDF'}</span></button></motion.section><motion.section className="report-card" whileHover={{y:-2}}><div className="report-icon csv"><Table/></div><div><h3>CSV metrics export</h3><p>Calculated values for further analysis.</p></div><button className="secondary" disabled={busy==='csv'} onClick={()=>download('csv')} aria-busy={busy==='csv'}>{busy==='csv'?<LoaderCircle className="report-busy-icon" size={16}/>:<Download size={16}/>}<span>{busy==='csv'?'Generating from verified metrics…':'Export CSV'}</span></button></motion.section></div></div>
}
