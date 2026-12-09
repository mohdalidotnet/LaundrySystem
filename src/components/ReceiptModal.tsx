import { Download, Printer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../services/api'
import type { ApiError } from '../types'
import { Button } from './ui/Button'
import { Loader } from './ui/Misc'
import { Modal } from './ui/Modal'
import { WhatsAppButton } from './WhatsAppButton'
import { money } from '../utils/format'

/** 80 mm thermal receipt (PDF from the server): preview, print, save as PDF, send on WhatsApp.
 *  Order receipt: pass orderId. Invoice receipt: pass collectionId. `number` is shown in the title and file name. */
export function ReceiptModal({ orderId, collectionId, number, previousBalance, onClose }: { orderId?: number; collectionId?: number; number: string; previousBalance?: number; onClose: () => void }) {
  const endpoint = collectionId ? `/collections/${collectionId}/receipt/` : `/orders/${orderId}/receipt/`
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [waError, setWaError] = useState('')
  const frame = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    let objectUrl: string | null = null
    api.get(endpoint, { responseType: 'blob' })
      .then((res) => { objectUrl = URL.createObjectURL(new Blob([res.data as BlobPart], { type: 'application/pdf' })); setUrl(objectUrl) })
      .catch((e: ApiError) => setError(e.message || 'The receipt could not be generated.'))
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [endpoint])

  const fileName = `${collectionId ? 'invoice_receipt' : 'receipt'}_${number}.pdf`
  const heading = `${collectionId ? 'Invoice receipt' : 'Receipt'} · ${number}`
  const save = () => {
    if (!url) return
    const a = document.createElement('a')
    a.href = url; a.download = fileName
    document.body.appendChild(a); a.click(); a.remove()
  }
  const print = () => {
    const w = frame.current?.contentWindow
    if (w) { w.focus(); w.print() } else if (url) window.open(url, '_blank')
  }

  return (
    <Modal open title={heading} onClose={onClose}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Close</Button>
        <WhatsAppButton endpoint={endpoint.replace('/receipt/', '/whatsapp/')} onError={setWaError} />
        <Button variant="secondary" icon={<Download size={16} />} disabled={!url} onClick={save}>Save PDF</Button>
        <Button icon={<Printer size={16} />} disabled={!url} onClick={print}>Print</Button>
      </>}>
      {Number(previousBalance) > 0 && <div className="prev-balance" role="status"><span>Previous balance (earlier unpaid orders)</span><b className="mono">{money(Number(previousBalance))}</b></div>}
      {waError && <div className="form-error" style={{ marginBottom: 10 }}>{waError}</div>}
      {error ? <div className="form-error">{error}</div>
        : !url ? <div style={{ padding: 32 }}><Loader label="Preparing the receipt…" /></div>
        : <iframe ref={frame} className="receipt-frame" src={`${url}#toolbar=0&view=FitH`} title={heading} />}
      <p className="cell-sub" style={{ margin: '10px 0 0' }}>Sized for 80 mm thermal paper. In the print dialog pick the thermal printer and set margins to “None”.</p>
    </Modal>
  )
}
