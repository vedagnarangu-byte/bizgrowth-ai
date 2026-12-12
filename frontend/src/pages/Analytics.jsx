import React, { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'
import { IndianRupee, TriangleAlert, Users, Package, TrendingUp } from 'lucide-react'
import { api } from '../api'
import { EmptyState, ErrorState, PageSkeleton } from '../components/Loading'

const titles = { sales: 'Sales intelligence', finance: 'Financial intelligence', inventory: 'Inventory intelligence', customers: 'Customer intelligence' }
const formatMoney = value => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const expenseColors = ['var(--chart-primary)', 'var(--chart-secondary)', 'var(--chart-amber)', 'var(--positive)', 'var(--accent-strong)']

export default function Analytics({ type }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [requestId, setRequestId] = useState(0)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    setData(null)
    api(`/api/analytics/${type}`, { signal: controller.signal })
      .then(result => setData(result))
      .catch(reason => {
        if (reason.name !== 'AbortError') setError(reason.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [type, requestId])

  if (loading) return <PageSkeleton kind="analytics" label={`Loading ${titles[type]} data`}/>
  if (error) return <ErrorState title={`Unable to load ${titles[type].toLowerCase()}`} message={error} onRetry={() => setRequestId(id => id + 1)}/>
  if (!data) return null

  return (
    <motion.div className="analytics-content" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .24 }}>
      <div className="page-heading"><div><span className="eyebrow">Analytics</span><h1>{titles[type]}</h1><p>{data.reporting_period.start} – {data.reporting_period.end}</p></div></div>
      {data.alerts?.length > 0 && <div className="alert-stack">{data.alerts.map((alert, index) => <motion.div className="alert-banner" key={`${alert.metric}-${index}`} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .05 }}><TriangleAlert/><div><strong>{alert.metric}</strong><p>{alert.message} {alert.next_step && <b>{alert.next_step}</b>}</p></div></motion.div>)}</div>}

      {type === 'sales' && <SalesAnalytics data={data} reduceMotion={reduceMotion}/>}
      {type === 'finance' && <FinanceAnalytics data={data} reduceMotion={reduceMotion}/>}
      {type === 'inventory' && <InventoryAnalytics data={data}/>}
      {type === 'customers' && <CustomerAnalytics data={data}/>}
      {data.data_quality_notes?.length > 0 && <div className="quality-note">{data.data_quality_notes.join(' ')}</div>}
    </motion.div>
  )
}

function SalesAnalytics({ data, reduceMotion }) {
  const monthly = data.metrics.monthly || []
  const products = data.metrics.products || []
  const firstMonth = monthly[0]
  const latestMonth = monthly[monthly.length - 1]
  const monthlySummary = firstMonth && latestMonth
    ? `${firstMonth.period} to ${latestMonth.period}: revenue moved from ${formatMoney(firstMonth.revenue)} to ${formatMoney(latestMonth.revenue)}.`
    : 'No monthly sales records are available for this period.'
  return <div className="analytics-stack">
    <section className="panel"><div className="panel-head"><div><h3>Monthly revenue</h3><p>Revenue calculated from validated sales records</p></div></div>
      <div className="chart tall">{monthly.length ? <ResponsiveContainer><AreaChart data={monthly} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}><defs><linearGradient id="salesRevenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-primary)" stopOpacity={.24}/><stop offset="100%" stopColor="var(--chart-primary)" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="var(--border)" vertical={false}/><XAxis dataKey="period" tick={{ fill: 'var(--text-secondary)' }}/><YAxis tick={{ fill: 'var(--text-secondary)' }}/><Tooltip cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '4 4' }} contentStyle={{ background: 'var(--surface)', borderColor: 'var(--border)', borderRadius: 10, color: 'var(--text-primary)', boxShadow: 'var(--shadow-float)' }} formatter={value => formatMoney(value)}/><Area type="monotone" dataKey="revenue" name="Revenue" stroke="var(--chart-primary)" strokeWidth={2.5} fill="url(#salesRevenueFill)" activeDot={{ r: 5 }} isAnimationActive={!reduceMotion} animationDuration={850}/></AreaChart></ResponsiveContainer> : <EmptyState compact icon={TrendingUp} title="No monthly sales trend yet" description="Upload valid sales records to see revenue over time."/>}</div>
      <p className="chart-summary" role="note">{monthlySummary}</p>
      {products.length ? <div className="table-wrap sticky-table"><table><thead><tr><th>Product</th><th>Units</th><th>Revenue</th></tr></thead><tbody>{products.map(product => <tr key={product.product}><td>{product.product}</td><td>{product.units}</td><td>{formatMoney(product.revenue)}</td></tr>)}</tbody></table></div> : <EmptyState compact icon={IndianRupee} title="No product sales in this period" description="Product performance will appear when validated sales data is available."/>}
    </section>
  </div>
}

function FinanceAnalytics({ data, reduceMotion }) {
  const metrics = data.metrics
  const categories = data.categories || []
  const [hiddenCategories, setHiddenCategories] = useState([])
  const visibleCategories = categories.filter(category => !hiddenCategories.includes(category.category))
  const toggleCategory = category => setHiddenCategories(current => current.includes(category) ? current.filter(item => item !== category) : [...current, category])
  return <>
    <div className="kpi-grid three analytics-kpis">
      {[['Revenue', metrics.revenue, IndianRupee, 'blue'], ['Expenses', metrics.expenses, IndianRupee, 'amber'], ['Recorded profit', metrics.profit, TrendingUp, metrics.profit >= 0 ? 'green' : 'red']].map(([label, value, Icon, tone]) => <motion.div className="kpi-card" key={label} whileHover={{ y: -2 }}><div className={`kpi-icon ${tone}`}><Icon size={18}/></div><div className="kpi-copy"><span>{label}</span><strong>{formatMoney(value)}</strong></div></motion.div>)}
    </div>
    <section className="panel"><div className="panel-head"><div><h3>Expense distribution</h3><p>Recorded expenses grouped by category</p></div></div>
      {categories.length ? <div className="finance-chart-layout"><div className="chart tall">{visibleCategories.length?<ResponsiveContainer><PieChart><Pie data={visibleCategories} dataKey="amount" nameKey="category" innerRadius={66} outerRadius={103} paddingAngle={3} stroke="var(--surface)" strokeWidth={3} isAnimationActive={!reduceMotion} animationDuration={750}>{visibleCategories.map(category => <Cell key={category.category} fill={expenseColors[categories.findIndex(item=>item.category===category.category)%expenseColors.length]}/>)}</Pie><Tooltip contentStyle={{ background: 'var(--surface)', borderColor: 'var(--border)', borderRadius: 10, color: 'var(--text-primary)', boxShadow: 'var(--shadow-float)' }} formatter={value => formatMoney(value)}/></PieChart></ResponsiveContainer>:<EmptyState compact icon={IndianRupee} title="All categories hidden" action="Show all categories" onAction={()=>setHiddenCategories([])}/>}</div><div className="expense-category-list" aria-label="Toggle expense categories">{categories.map((category, index) => <button type="button" aria-pressed={!hiddenCategories.includes(category.category)} className={hiddenCategories.includes(category.category)?'hidden-category':''} key={category.category} onClick={()=>toggleCategory(category.category)}><i style={{ background: expenseColors[index % expenseColors.length] }}/><span>{category.category}</span><strong>{formatMoney(category.amount)}</strong></button>)}</div></div> : <EmptyState compact icon={IndianRupee} title="No expense categories yet" description="Upload expense records to review how recorded costs are distributed."/>}
    </section>
  </>
}

function InventoryAnalytics({ data }) {
  const items = data.metrics.items || []
  return <section className="panel"><div className="panel-head"><div><h3>Current inventory</h3><p>Latest available stock snapshot</p></div><span className="tag">{items.length} products</span></div>
    {items.length ? <div className="table-wrap sticky-table"><table><thead><tr><th>Product</th><th>Stock</th><th>Reorder level</th><th>Unit cost</th><th>Status</th></tr></thead><tbody>{items.map(item => <tr key={item.product_id}><td><b>{item.product_name}</b><small>{item.product_id}</small></td><td>{item.stock_quantity}</td><td>{item.reorder_level}</td><td>{formatMoney(item.unit_cost)}</td><td><span className={`status ${item.stock_quantity <= item.reorder_level ? 'danger' : 'good'}`}>{item.stock_quantity <= item.reorder_level ? 'Low stock' : 'Healthy'}</span></td></tr>)}</tbody></table></div> : <EmptyState compact icon={Package} title="No inventory snapshots" description="Upload an inventory file to review stock and reorder levels."/>}
  </section>
}

function CustomerAnalytics({ data }) {
  const metrics = data.metrics
  if (!metrics.unique_customers) return <EmptyState icon={Users} title="No customer purchase history yet" description="Upload sales records with customer identifiers to calculate repeat purchase activity."/>
  const repeatRate = Number.isFinite(metrics.repeat_rate) ? `${metrics.repeat_rate.toFixed(2)}%` : 'Unavailable'
  return <div className="kpi-grid three analytics-kpis">
    <MetricCard label="Unique customers" value={metrics.unique_customers} icon={Users} tone="blue"/>
    <MetricCard label="Repeat customers" value={metrics.repeat_customers} icon={Users} tone="green"/>
    <MetricCard label="Repeat customer rate" value={repeatRate} icon={TrendingUp} tone="accent"/>
  </div>
}

function MetricCard({ label, value, icon: Icon, tone }) {
  return <motion.div className="kpi-card" whileHover={{ y: -2 }}><div className={`kpi-icon ${tone}`}><Icon size={18}/></div><div className="kpi-copy"><span>{label}</span><strong>{value}</strong></div></motion.div>
}
