import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, CheckCircle, Database, Download, FileSpreadsheet, RefreshCw, UploadCloud } from 'lucide-react'
import { api, uploadWithProgress } from '../api'
import { useToast } from '../toast'
import { EmptyState } from '../components/Loading'

const templates = ['sales_template.csv', 'expenses_template.csv', 'inventory_template.csv', 'customers_template.csv']
const templateHeaders = {
  sales_template: 'sale_id,date,product_id,product_name,quantity,unit_price,customer_id',
  expenses_template: 'expense_id,date,category,description,amount',
  inventory_template: 'product_id,product_name,stock_quantity,reorder_level,unit_cost,snapshot_date',
  customers_template: 'customer_id,customer_name,registration_date',
}
const maxFileSize = 10 * 1024 * 1024

export default function DataManagement() {
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [uploads, setUploads] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [previewType, setPreviewType] = useState('sales')
  const [preview, setPreview] = useState([])
  const [previewLoading, setPreviewLoading] = useState(true)
  const [previewError, setPreviewError] = useState('')
  const [uploadsLoading, setUploadsLoading] = useState(true)
  const [uploadsError, setUploadsError] = useState('')
  const [progress, setProgress] = useState(0)
  const [uploadNotice, setUploadNotice] = useState('')
  const controller = useRef(null)
  const toast = useToast()

  const loadUploads = async () => {
    setUploadsLoading(true)
    setUploadsError('')
    try { setUploads(await api('/api/data/uploads')) }
    catch (reason) { setUploadsError(reason.message) }
    finally { setUploadsLoading(false) }
  }

  const loadPreview = async type => {
    setPreviewType(type)
    setPreviewLoading(true)
    setPreviewError('')
    try { setPreview(await api(`/api/data/records?record_type=${type}`)) }
    catch (reason) { setPreviewError(reason.message) }
    finally { setPreviewLoading(false) }
  }

  useEffect(() => {
    loadUploads()
    loadPreview('sales')
  }, [])

  const chooseFile = nextFile => {
    if (!nextFile) return
    const extension = nextFile.name.split('.').pop()?.toLowerCase()
    if (!['csv', 'xlsx'].includes(extension)) {
      setError('Only CSV and Excel (.xlsx) files are supported.')
      return
    }
    if (nextFile.size > maxFileSize) {
      setError('File size must not exceed 10 MB.')
      return
    }
    setError('')
    setUploadNotice('')
    setResult(null)
    setFile(nextFile)
  }

  const upload = async () => {
    if (!file) {
      setError('Please select a file to upload.')
      return
    }
    const abortController = new AbortController()
    controller.current = abortController
    setBusy(true)
    setError('')
    setUploadNotice('')
    setResult(null)
    setProgress(0)
    const body = new FormData()
    body.append('file', file)
    try {
      const response = await uploadWithProgress('/api/data/upload', body, setProgress, abortController.signal)
      setResult(response)
      setUploadNotice('Import validation complete.')
      await Promise.all([loadPreview(previewType), loadUploads()])
      toast(`Validated ${response.accepted} ${response.record_type} records.`)
    } catch (reason) {
      if (reason.name === 'AbortError') {
        setProgress(0)
        setUploadNotice('Upload cancelled. Your selected file is ready to retry.')
      } else {
        setError(reason.message)
        toast(reason.message, 'error')
      }
    } finally {
      controller.current = null
      setBusy(false)
    }
  }

  const cancelUpload = () => controller.current?.abort()

  const deleteDataset = async type => {
    if (!window.confirm(`Delete all ${type} records?`)) return
    try {
      await api(`/api/data/records/${type}`, { method: 'DELETE' })
      await Promise.all([loadPreview(type), loadUploads()])
      toast(`${type[0].toUpperCase()}${type.slice(1)} dataset deleted.`)
    } catch (reason) {
      setError(reason.message)
      toast(reason.message, 'error')
    }
  }

  const downloadTemplate = name => {
    const blob = new Blob([`${templateHeaders[name.split('.')[0]]}\n`], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow">Source control</span><h1>Data management</h1><p>Upload, validate and monitor business records.</p></div></div>
      <AnimatePresence>{error && <motion.div className="error-banner" role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><AlertCircle size={16}/>{error}</motion.div>}</AnimatePresence>

      <div className="upload-grid">
        <motion.section className="panel upload-panel" whileHover={{ y: -2 }}>
          <div
            className={`upload-drop ${file ? 'has-file' : ''} ${dragging ? 'drag-active' : ''}`}
            onDragEnter={event => { event.preventDefault(); setDragging(true) }}
            onDragOver={event => event.preventDefault()}
            onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }}
            onDrop={event => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0]) }}
          >
            <motion.div className="upload-icon" animate={dragging ? { scale: 1.08, rotate: -4 } : { scale: 1, rotate: 0 }}><UploadCloud/></motion.div>
            <h3>{dragging ? 'Drop to add your file' : file ? 'Ready to validate' : 'Bring your business data'}</h3>
            <p>Drop a CSV or Excel file here, or browse to select one.</p>
            <label className="secondary file-picker">Choose file<input className="sr-only" type="file" accept=".csv,.xlsx" disabled={busy} onChange={event => chooseFile(event.target.files[0])}/></label>
            {file && <motion.div className="upload-file-card" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}><FileSpreadsheet size={17}/><span className="upload-file-name">{file.name}</span><span className="upload-file-size">{(file.size / (1024 * 1024)).toFixed(2)} MB</span></motion.div>}
            <small className="upload-limit">CSV or XLSX · Maximum 10 MB</small>
            <button className="primary" type="button" onClick={upload} disabled={busy}>{busy ? 'Uploading…' : 'Upload and validate'}</button>
            {busy && <div className="upload-working" role="status" aria-live="polite">
              <div className="upload-progress" role="progressbar" aria-label="File transfer progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress}><motion.span initial={false} animate={{ width: `${progress}%` }} transition={{ ease: 'easeOut', duration: .2 }}/></div>
              <small>{progress < 100 ? `Transferring file · ${progress}%` : 'Upload sent · waiting for server validation'}</small>
              <button type="button" className="secondary upload-progress-cancel" onClick={cancelUpload}>Cancel upload</button>
            </div>}
            {!busy && uploadNotice && <motion.p className="upload-stage" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><CheckCircle size={14}/>{uploadNotice}</motion.p>}
          </div>
        </motion.section>
        <section className="panel"><div className="panel-head"><div><h3>Download templates</h3><p>Use these headers for predictable imports</p></div></div><div className="template-list">{templates.map(template => <button key={template} onClick={() => downloadTemplate(template)}><Download size={16}/><span>{template.replace('_template', '')}</span></button>)}</div></section>
      </div>

      <AnimatePresence>{result && <motion.section className="panel validation" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><div className="panel-head"><div><h3>Latest validation summary</h3><p>{result.record_type}</p></div><CheckCircle className="validation-success"/></div><div className="validation-stats"><motion.div initial={{ scale: .96 }} animate={{ scale: 1 }}><CheckCircle/><strong>{result.accepted}</strong><span>Accepted</span></motion.div><motion.div initial={{ scale: .96 }} animate={{ scale: 1 }} transition={{ delay: .05 }}><AlertCircle/><strong>{result.rejected}</strong><span>Rejected</span></motion.div><motion.div initial={{ scale: .96 }} animate={{ scale: 1 }} transition={{ delay: .1 }}><RefreshCw/><strong>{result.duplicates}</strong><span>Duplicates</span></motion.div></div>
        {result.errors?.length > 0 && <details className="validation-errors"><summary>Review {result.errors.length} validation issue{result.errors.length === 1 ? '' : 's'}</summary><div className="validation-error-list">{result.errors.map((item, index) => <div key={`${item.row}-${index}`}><b>Row {item.row}</b>: {item.errors.join(', ')}</div>)}</div></details>}
      </motion.section>}</AnimatePresence>

      <section className="panel"><div className="panel-head"><div><h3>Validated record preview</h3><p>Stored records for the active workspace</p></div><div className="record-actions"><select aria-label="Record type" value={previewType} onChange={event => loadPreview(event.target.value)}><option value="sales">Sales</option><option value="expenses">Expenses</option><option value="inventory">Inventory</option><option value="customers">Customers</option></select><button className="secondary danger-button" onClick={() => deleteDataset(previewType)}>Delete dataset</button></div></div>
        {previewLoading ? <div className="skeleton skeleton-table" role="status" aria-label={`Loading ${previewType} records`}/> : previewError ? <div className="error-inline" role="alert"><span>{previewError}</span><button className="secondary" onClick={() => loadPreview(previewType)}>Retry</button></div> : preview.length ? <div className="table-wrap sticky-table"><table><thead><tr>{Object.keys(preview[0]).slice(0, 7).map(key => <th key={key}>{key.replaceAll('_', ' ')}</th>)}</tr></thead><tbody><AnimatePresence initial={false}>{preview.slice(0, 8).map((row, index) => <motion.tr key={row.id || row.sale_id || row.expense_id || row.product_id || row.customer_id || index} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: index * .025 }}>{Object.keys(row).slice(0, 7).map(key => <td key={key}>{String(row[key] ?? '—')}</td>)}</motion.tr>)}</AnimatePresence></tbody></table></div> : <EmptyState compact icon={Database} title={`No validated ${previewType} records`} description="Select another record type or upload a file to preview stored data."/>}
      </section>

      <section className="panel"><div className="panel-head"><div><h3>Upload history</h3><p>Most recent imports</p></div></div>
        {uploadsLoading ? <div className="upload-history-skeleton">{Array.from({ length: 4 }, (_, index) => <div className="skeleton" key={index}/>)}</div> : uploadsError ? <div className="error-inline" role="alert"><span>{uploadsError}</span><button className="secondary" onClick={loadUploads}>Retry</button></div> : uploads.length ? <div className="table-wrap sticky-table"><table><thead><tr><th>File</th><th>Type</th><th>Accepted</th><th>Rejected</th><th>Duplicates</th><th>Date</th></tr></thead><tbody>{uploads.map(upload => <tr key={upload.id}><td>{upload.filename}</td><td><span className="tag">{upload.record_type}</span></td><td>{upload.accepted}</td><td>{upload.rejected}</td><td>{upload.duplicates}</td><td>{new Date(upload.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div> : <EmptyState compact icon={Database} title="No uploads yet" description="Your validated import history will appear here."/>}
      </section>
    </div>
  )
}
