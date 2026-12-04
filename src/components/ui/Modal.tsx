import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  open: boolean
  title: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: 'md' | 'lg' | 'xl'
  variant?: 'modal' | 'drawer'
  wide?: boolean
}

export function Modal({ open, title, onClose, children, footer, size = 'md', variant = 'modal', wide }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])
  if (!open) return null
  const head = (
    <div className="modal-head">
      <h3>{title}</h3>
      <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><X size={18} /></button>
    </div>
  )
  const body = (
    <>
      {head}
      <div className="modal-body">{children}</div>
      {footer && <div className="modal-foot">{footer}</div>}
    </>
  )
  return createPortal(
    variant === 'drawer' ? (
      <div className="drawer-layer" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <aside className={`drawer ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">{body}</aside>
      </div>
    ) : (
      <div className="modal-layer" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className={`modal ${size !== 'md' ? size : ''}`} role="dialog" aria-modal="true">{body}</div>
      </div>
    ),
    document.body,
  )
}
