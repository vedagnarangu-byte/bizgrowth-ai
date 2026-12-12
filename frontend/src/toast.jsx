import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, CircleAlert, X } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const toast = useCallback((message, tone = 'success') => {
    const id = crypto.randomUUID()
    setItems(current => [...current, { id, message, tone }])
    window.setTimeout(() => setItems(current => current.filter(item => item.id !== id)), 4200)
  }, [])
  const dismiss = id => setItems(current => current.filter(item => item.id !== id))
  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        <AnimatePresence>
          {items.map(item => (
            <motion.div
              className={`toast toast-${item.tone}`}
              key={item.id}
              initial={{ opacity: 0, x: 24, scale: .97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 16, scale: .97 }}
              transition={{ duration: .2 }}
              role="status"
            >
              {item.tone === 'error' ? <CircleAlert size={18}/> : <CheckCircle2 size={18}/>}
              <span>{item.message}</span>
              <button aria-label="Dismiss notification" onClick={() => dismiss(item.id)}><X size={15}/></button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used within ToastProvider')
  return context.toast
}
