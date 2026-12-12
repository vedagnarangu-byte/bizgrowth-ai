import React, { useEffect, useRef, useState } from 'react'
import { animate, motion, useReducedMotion } from 'motion/react'
import { Area, AreaChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { IndianRupee, ReceiptIndianRupee, TrendingUp, Percent, TriangleAlert } from 'lucide-react'
import { api } from '../api'
import { EmptyState, ErrorState, PageSkeleton } from '../components/Loading'

const formatMoney = n => n == null ? 'Unavailable' : `₹${Number(n).toLocaleString('en-IN', {maximumFractionDigits:2, minimumFractionDigits:2})}`
const formatPct = n => n == null ? 'Unavailable' : `${Number(n).toFixed(2)}%`

function Kpi({label, value, icon:Icon, tone, trend}) {
  return <motion.div className="kpi-card" title={`${label}: ${value}`} whileHover={{y:-3}} transition={{duration:.18}}>
    <div className={`kpi-icon ${tone}`}><Icon size={19}/></div>
    <div className="kpi-copy"><span>{label}</span><strong><CountValue value={value}/></strong></div>
    {trend?.length > 1 && <MiniTrend values={trend} label={`${label} historical trend`}/>}
  </motion.div>
}

function CountValue({value}){
  const [current,setCurrent]=useState(0)
  const currentRef=useRef(0)
  const reduceMotion=useReducedMotion()
  const number=Number(String(value).replace(/[₹,%]/g,'').replaceAll(',',''))
  useEffect(()=>{
    if(!Number.isFinite(number))return
    if(reduceMotion){currentRef.current=number;setCurrent(number);return}
    const controls=animate(currentRef.current,number,{duration:.8,ease:'easeOut',onUpdate:value=>{currentRef.current=value;setCurrent(value)}})
    return ()=>controls.stop()
  },[number,reduceMotion])
  if(!Number.isFinite(number))return value
  const original=String(value)
  const decimals=(original.split('.')[1]||'').replace(/[^\d].*$/,'').length
  const formatted=current.toLocaleString('en-IN',{minimumFractionDigits:decimals,maximumFractionDigits:decimals})
  return `${original.includes('₹')?'₹':''}${formatted}${original.includes('%')?'%':''}`
}

function MiniTrend({values,label}){
  const reduceMotion=useReducedMotion()
  const min=Math.min(...values),max=Math.max(...values),range=max-min||1
  const path=values.map((value,index)=>{
    const x=2+(index/(values.length-1))*96
    const y=25-((value-min)/range)*20
    return `${index===0?'M':'L'}${x.toFixed(1)} ${y.toFixed(1)}`
  }).join(' ')
  return <svg className="kpi-sparkline" viewBox="0 0 100 28" role="img" aria-label={label}>
    <motion.path d={path} fill="none" stroke="var(--chart-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" initial={reduceMotion?false:{pathLength:0}} animate={{pathLength:1}} transition={{duration:.65,ease:'easeOut'}}/>
  </svg>
}

function ChartLegend({series,selected,onToggle}){
  return <div className="chart-legend" aria-label="Toggle chart series">{series.map(item=><button type="button" key={item.key} aria-pressed={selected.includes(item.key)} className={selected.includes(item.key)?'':'muted'} onClick={()=>onToggle(item.key)}><i style={{'--legend-color':item.color}}/>{item.label}</button>)}</div>
}

export default function Dashboard() {
  const [data,setData]=useState(null); const [loading,setLoading]=useState(true); const [error,setError]=useState('')
  const [start,setStart]=useState(''); const [end,setEnd]=useState('')
  const [visibleSeries,setVisibleSeries]=useState(['revenue','expenses','profit_margin'])
  const reduceMotion=useReducedMotion()
  const load=()=>{setLoading(true);setError('');const query=start&&end?`?start=${start}&end=${end}`:'';api(`/api/dashboard${query}`).then(d=>{setData(d);if(!start&&d.reporting_period){setStart(d.reporting_period.start);setEnd(d.reporting_period.end)}}).catch(e=>setError(e.message)).finally(()=>setLoading(false))}
  useEffect(load,[])
  if(loading)return <PageSkeleton kind="dashboard" label="Loading your business overview"/>
  if(error)return <ErrorState title="Unable to load dashboard" message={error} onRetry={load}/>
  const m=data.metrics
  if(Number(m.revenue)===0&&Number(m.expenses)===0&&!data.sales?.monthly?.length&&!data.sales?.products?.length)return <EmptyState icon={TrendingUp} title="Upload business data or load sample data to get started." description="Add a CSV or Excel file in Data Management, or load fictional sample data from Settings." action="Open data management" to="/data"/>
  const trends=data.trends||[]
  const profitTrend=trends.map(row=>Number(row.revenue)-Number(row.expenses))
  const marginTrend=trends.map(row=>row.revenue?((Number(row.revenue)-Number(row.expenses))/Number(row.revenue))*100:null).filter(value=>value!==null)
  const chartData=trends.map(row=>({...row,profit_margin:row.revenue?((Number(row.revenue)-Number(row.expenses))/Number(row.revenue))*100:null}))
  const firstTrend=chartData[0]
  const latestTrend=chartData[chartData.length-1]
  const monthlySummary=firstTrend&&latestTrend
    ? `${firstTrend.period} to ${latestTrend.period}: revenue moved from ${formatMoney(firstTrend.revenue)} to ${formatMoney(latestTrend.revenue)}. Latest recorded profit was ${formatMoney(Number(latestTrend.revenue)-Number(latestTrend.expenses))}${latestTrend.profit_margin==null?'':` (${formatPct(latestTrend.profit_margin)} margin)`}.`
    : 'No monthly business records are available for this period.'
  const topProduct=data.sales.products[0]
  const toggleSeries=key=>setVisibleSeries(current=>current.includes(key)?current.filter(item=>item!==key):[...current,key])
  return (
    <motion.div className="dashboard-content" initial="hidden" animate="visible" variants={{hidden:{opacity:0},visible:{opacity:1,transition:{staggerChildren:.07}}}}>
      <div className="page-heading dashboard-heading"><div><span className="eyebrow">Business overview</span><h1>Good business starts with clarity.</h1><p>Here’s how your business is performing for {data.reporting_period.start} – {data.reporting_period.end}.</p></div><div className="date-controls"><label>From<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label>To<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label><button className="secondary" onClick={load}>Apply</button></div></div>
      <motion.div className="kpi-grid dashboard-kpis" variants={{hidden:{opacity:0},visible:{opacity:1,transition:{staggerChildren:.08}}}}>
        <Kpi label="Total Revenue" value={formatMoney(m.revenue)} icon={IndianRupee} tone="blue" trend={trends.map(row=>Number(row.revenue))}/>
        <Kpi label="Total Expenses" value={formatMoney(m.expenses)} icon={ReceiptIndianRupee} tone="amber" trend={trends.map(row=>Number(row.expenses))}/>
        <Kpi label="Recorded Profit" value={formatMoney(m.profit)} icon={TrendingUp} tone="green" trend={profitTrend}/>
        <Kpi label="Profit Margin" value={formatPct(m.profit_margin)} icon={Percent} tone="accent" trend={marginTrend}/>
        <Kpi label="Revenue Growth" value={formatPct(m.revenue_growth)} icon={TrendingUp} tone={m.revenue_growth==null?'blue':m.revenue_growth>=0?'green':'red'}/>
        <Kpi label="Active Alerts" value={m.active_alerts} icon={TriangleAlert} tone="red"/>
      </motion.div>
      <div className="chart-grid">
        <section className="panel wide"><div className="panel-head"><div><h3>Revenue, expenses & margin</h3><p>Calculated monthly business performance</p></div></div>
          <ChartLegend series={[{key:'revenue',label:'Revenue',color:'var(--chart-primary)'},{key:'expenses',label:'Expenses',color:'var(--chart-amber)'},{key:'profit_margin',label:'Profit margin',color:'var(--positive)'}]} selected={visibleSeries} onToggle={toggleSeries}/>
          <div className="chart"><ResponsiveContainer><AreaChart data={chartData} margin={{top:8,right:8,left:0,bottom:0}}>
            <defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-primary)" stopOpacity={.24}/><stop offset="100%" stopColor="var(--chart-primary)" stopOpacity={0}/></linearGradient><linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-amber)" stopOpacity={.16}/><stop offset="100%" stopColor="var(--chart-amber)" stopOpacity={0}/></linearGradient></defs>
            <CartesianGrid stroke="var(--border)" vertical={false}/><XAxis dataKey="period" tick={{fill:'var(--text-secondary)'}}/><YAxis yAxisId="money" tick={{fill:'var(--text-secondary)'}}/><YAxis yAxisId="percent" orientation="right" tick={{fill:'var(--text-secondary)'}} tickFormatter={value=>`${value}%`} width={38}/>
            <Tooltip contentStyle={{background:'var(--surface)',borderColor:'var(--border)',borderRadius:10,color:'var(--text-primary)',boxShadow:'var(--shadow-float)'}} formatter={(value,key)=>[key==='profit_margin'?formatPct(value):formatMoney(value),key==='profit_margin'?'Profit margin':key==='revenue'?'Revenue':'Expenses']}/>
            {visibleSeries.includes('revenue')&&<Area yAxisId="money" type="monotone" dataKey="revenue" stroke="var(--chart-primary)" strokeWidth={2.5} fill="url(#revenueFill)" activeDot={{r:4}} isAnimationActive={!reduceMotion} animationDuration={800}/>}
            {visibleSeries.includes('expenses')&&<Area yAxisId="money" type="monotone" dataKey="expenses" stroke="var(--chart-amber)" strokeWidth={2} fill="url(#expenseFill)" activeDot={{r:4}} isAnimationActive={!reduceMotion} animationDuration={900}/>}
            {visibleSeries.includes('profit_margin')&&<Line yAxisId="percent" type="monotone" dataKey="profit_margin" stroke="var(--positive)" strokeWidth={2} dot={false} activeDot={{r:4}} connectNulls={false} isAnimationActive={!reduceMotion} animationDuration={1000}/>}
          </AreaChart></ResponsiveContainer></div><p className="chart-summary" role="note">{monthlySummary}</p></section>
        <section className="panel"><div className="panel-head"><div><h3>Product performance</h3><p>Revenue by product</p></div></div><div className="chart"><ResponsiveContainer><BarChart data={data.sales.products.slice(0,6)}><CartesianGrid stroke="var(--border)" vertical={false}/><XAxis dataKey="product" tick={{fill:'var(--text-secondary)',fontSize:11}}/><YAxis tick={{fill:'var(--text-secondary)'}}/><Tooltip contentStyle={{background:'var(--surface)',borderColor:'var(--border)',borderRadius:10,color:'var(--text-primary)'}} formatter={v=>formatMoney(v)}/><Bar dataKey="revenue" fill="var(--chart-secondary)" radius={[5,5,0,0]} isAnimationActive={!reduceMotion} animationDuration={800}/></BarChart></ResponsiveContainer></div><p className="chart-summary" role="note">{topProduct?`Top product by recorded revenue: ${topProduct.product}, ${formatMoney(topProduct.revenue)}.`:'No product sales are available for this period.'}</p></section>
      </div>
      <div className="bottom-grid">
        <section className="panel"><div className="panel-head"><div><h3>Business alerts</h3><p>{data.alerts.length} detected conditions</p></div></div>{data.alerts.length?data.alerts.slice(0,4).map((a,i)=><motion.div className="alert-row" key={i} initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} transition={{delay:i*.05}}><span className={`alert-dot ${a.severity.toLowerCase()}`}/><div><strong>{a.area} · {a.metric}</strong><p>{a.message}</p>{a.next_step&&<small>{a.next_step}</small>}</div></motion.div>):<EmptyState compact title="No active business alerts" description="No significant risks were detected for this reporting period."/>}</section>
        <section className="panel"><div className="panel-head"><div><h3>Customer summary</h3><p>Selected reporting period</p></div></div><div className="customer-cards"><div><span>Unique customers</span><strong>{data.customers.unique_customers}</strong></div><div><span>Repeat customers</span><strong>{data.customers.repeat_customers}</strong></div><div><span>Repeat rate</span><strong>{formatPct(data.customers.repeat_rate)}</strong></div></div></section>
      </div>
    </motion.div>
  )
}
