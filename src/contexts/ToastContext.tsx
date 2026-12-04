import { CheckCircle2, Info, TriangleAlert, X, XCircle } from 'lucide-react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

type Kind = 'success' | 'error' | 'info' | 'warning'
interface Toast { id: number; kind: Kind; title: string; message?: string }
interface ToastApi { notify: (kind: Kind, title: string, message?: string) => void; success: (t: string, m?: string) => void; error: (t: string, m?: string) => void }

const ToastContext = createContext<ToastApi | null>(null)
const ICONS = { success: CheckCircle2, error: XCircle, info: Info, warning: TriangleAlert }
const TONES = { success: 'tone-green', error: 'tone-red', info: 'tone-brand', warning: 'tone-amber' }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id))
  const notify = useCallback((kind: Kind, title: string, message?: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-3), { id, kind, title, message }])
    setTimeout(() => dismiss(id), kind === 'error' ? 6000 : 3500)
  }, [])
  const api: ToastApi = {
    notify,
    success: (t, m) => notify('success', t, m),
    error: (t, m) => notify('error', t, m),
  }
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => {
          const Icon = ICONS[t.kind]
          return (
            <div key={t.id} className="toast">
              <div className={`t-icon ${TONES[t.kind]}`}><Icon size={16} /></div>
              <div style={{ flex: 1 }}><b>{t.title}</b>{t.message && <span>{t.message}</span>}</div>
              <button className="btn btn-ghost btn-icon" onClick={() => dismiss(t.id)} aria-label="Dismiss"><X size={14} /></button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
