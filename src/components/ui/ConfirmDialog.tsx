import { TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'

interface Props {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => Promise<unknown> | void
  onClose: () => void
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger = true, onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try { await onConfirm(); onClose() } finally { setBusy(false) }
  }
  return (
    <Modal open={open} title={title} onClose={onClose} footer={<>
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={run}>{confirmLabel}</Button>
    </>}>
      <div style={{ display: 'flex', gap: 14 }}>
        <div className={`stat-icon ${danger ? 'tone-red' : 'tone-brand'}`}><TriangleAlert size={20} /></div>
        <div className="muted" style={{ paddingTop: 2 }}>{message}</div>
      </div>
    </Modal>
  )
}
