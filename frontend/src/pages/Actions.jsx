import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { api } from '../api'
import { Check, RotateCcw, X, UserRound, LayoutGrid, List, GripVertical, CircleCheck, ClipboardCheck } from 'lucide-react'
import { useToast } from '../toast'
import { EmptyState, ErrorState, PageSkeleton } from '../components/Loading'

const columns = ['Proposed', 'Approved', 'In Progress', 'Completed', 'Rejected']

export default function Actions() {
  const [items, setItems] = useState([])
  const [users, setUsers] = useState([])
  const [error, setError] = useState('')
  const [userError, setUserError] = useState('')
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState('board')
  const [dragId, setDragId] = useState(null)
  const [dragOver, setDragOver] = useState('')
  const toast = useToast()

  const load = async (showSkeleton = false) => {
    if (showSkeleton) setLoading(true)
    setError('')
    try { setItems(await api('/api/actions')) }
    catch (reason) { setError(reason.message) }
    finally { if (showSkeleton) setLoading(false) }
  }
  useEffect(() => {
    let active = true
    Promise.allSettled([api('/api/actions'), api('/api/business/users')])
      .then(([actions, businessUsers]) => {
        if (!active) return
        if (actions.status === 'fulfilled') setItems(actions.value)
        else setError(actions.reason.message)
        if (businessUsers.status === 'fulfilled') setUsers(businessUsers.value)
        else setUserError(businessUsers.reason.message)
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const update = async (id, status) => {
    try {
      await api(`/api/actions/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      await load()
      toast(`Action moved to ${status.toLowerCase()}.`)
    } catch (e) {
      setError(e.message)
      toast(e.message, 'error')
    }
  }

  const assign = async (id, assigned_to) => {
    try {
      await api(`/api/actions/${id}`, { method: 'PATCH', body: JSON.stringify({ assigned_to: assigned_to || null }) })
      load()
      toast('Action assignment updated.')
    } catch (e) {
      setError(e.message)
      toast(e.message, 'error')
    }
  }

  const setDueDate = async (id, due_date) => {
    try {
      await api(`/api/actions/${id}`, { method: 'PATCH', body: JSON.stringify({ due_date: due_date || null }) })
      load()
    } catch (e) {
      setError(e.message)
      toast(e.message, 'error')
    }
  }

  const dropOn = (status) => {
    if (!dragId) return
    const action = items.find(item => item.id === dragId)
    if (action?.status !== status) update(dragId, status)
    setDragId(null)
    setDragOver('')
  }

  const controls = action => (
    <div className="row-actions">
      {action.status === 'Proposed' && <>
        <button className="approve" title="Approve" onClick={() => update(action.id, 'Approved')}><Check size={15}/><span>Approve</span></button>
        <button className="reject" title="Reject" onClick={() => update(action.id, 'Rejected')}><X size={15}/><span>Reject</span></button>
      </>}
      {action.status === 'Approved' && <button className="progress" onClick={() => update(action.id, 'In Progress')}><RotateCcw size={15}/>Start</button>}
      {action.status === 'In Progress' && <button className="progress" onClick={() => update(action.id, 'Completed')}><Check size={15}/>Complete</button>}
    </div>
  )

  return (
    <div>
      <div className="page-heading">
        <div><span className="eyebrow">Execution</span><h1>Action plans</h1><p>Move approved recommendations into accountable work.</p></div>
        <div className="view-switch" role="group" aria-label="Action plan view">
          <button className={view === 'board' ? 'selected' : ''} onClick={() => setView('board')} aria-label="Board view"><LayoutGrid size={16}/></button>
          <button className={view === 'table' ? 'selected' : ''} onClick={() => setView('table')} aria-label="Table view"><List size={16}/></button>
        </div>
      </div>
      {loading ? <PageSkeleton kind="actions" label="Loading action plans"/> : error && !items.length ? <ErrorState title="Unable to load action plans" message={error} onRetry={() => load(true)}/> : !items.length ? <EmptyState icon={ClipboardCheck} title="No action plans yet" description="Create a proposed plan from a data-backed growth recommendation. Owners can review it before work begins." action="Explore recommendations" to="/recommendations"/> : <>
      {error && <ErrorState title="Unable to refresh action plans" message={error} onRetry={() => load()}/>}
      {userError && <div className="quality-note" role="status">Action assignments are unavailable: {userError}</div>}
      <div className="action-summary"><span><b>{items.length}</b> plans</span><span><CircleCheck size={14}/><b>{items.filter(item => item.status === 'Completed').length}</b> completed</span></div>
      {view === 'board' ? (
        <div className="kanban-board">
          {columns.map(status => {
            const columnItems = items.filter(item => item.status === status)
            return (
              <section className={`kanban-column column-${status.toLowerCase().replaceAll(' ', '-')} ${dragOver === status ? 'drag-target-active' : ''}`} key={status}
                onDragEnter={() => setDragOver(status)} onDragOver={event => { event.preventDefault(); setDragOver(status) }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragOver('') }} onDrop={() => dropOn(status)}>
                <header><span className="column-marker"/><h2>{status}</h2><span className="column-count">{columnItems.length}</span></header>
                <div className="kanban-cards">
                  <AnimatePresence mode="popLayout">
                    {columnItems.map(action => (
                      <motion.article className="kanban-card" key={action.id} layout
                        draggable={action.status !== 'Completed' && action.status !== 'Rejected'}
                        onDragStart={() => setDragId(action.id)} onDragEnd={() => { setDragId(null); setDragOver('') }}
                        initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,scale:.97}}
                        whileHover={{y:-2}} transition={{duration:.18}}>
                        <div className="kanban-card-meta"><span className={`status action-${action.status.toLowerCase().replace(' ','-')}`}>{action.status}</span>{action.status === 'Completed' ? <CircleCheck size={15} className="action-completed-check"/> : <GripVertical size={15} aria-hidden="true"/>}</div>
                        <h3>{action.title}</h3>
                        <details className="action-details"><summary>Task details</summary><p>{action.description}</p></details>
                        <div className="kanban-card-fields">
                          <label><UserRound size={13}/><select aria-label="Assign action" value={action.assigned_to || ''} onChange={event => assign(action.id,event.target.value)}><option value="">Unassigned</option>{users.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
                          <input aria-label="Action due date" className="due-date" type="date" value={action.due_date || ''} onChange={event => setDueDate(action.id,event.target.value)}/>
                        </div>
                        {controls(action)}
                      </motion.article>
                    ))}
                  </AnimatePresence>
                  {!columnItems.length && <div className="kanban-empty">Drop an eligible action here</div>}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <section className="panel"><div className="table-wrap sticky-table"><table><thead><tr><th>Action</th><th>Assignment</th><th>Due date</th><th>Status</th><th>Controls</th></tr></thead><tbody>
          {items.map(action => <tr key={action.id}><td><b>{action.title}</b><details className="action-details"><summary>Task details</summary><small>{action.description}</small></details></td>
            <td><div className="assignee-select"><UserRound size={14}/><select value={action.assigned_to || ''} onChange={event => assign(action.id,event.target.value)}><option value="">Unassigned</option>{users.map(user => <option key={user.id} value={user.id}>{user.name} · {user.role}</option>)}</select></div></td>
            <td><input className="due-date" type="date" value={action.due_date || ''} onChange={event => setDueDate(action.id,event.target.value)}/></td>
            <td><span className={`status action-${action.status.toLowerCase().replace(' ','-')}`}>{action.status}</span></td><td>{controls(action)}</td>
          </tr>)}
        </tbody></table></div>{!items.length && <div className="muted-empty">No action plans have been created.</div>}</section>
      )}
      </>}
    </div>
  )
}
