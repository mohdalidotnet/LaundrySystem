/* Pay several bills (purchases) of one supplier in one payment voucher. */
import { HandCoins } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLookup } from '../hooks/useLookup'
import { http } from '../services/api'
import type { ApiError } from '../types'
import { date, money, today } from '../utils/format'
import { Button } from './ui/Button'
import { DateInput } from './ui/DateInput'
import { Modal } from './ui/Modal'

interface Bill { purchase_id: number; purchase_date: string; supplier_reference_no: string | null; total_amount: number; paid_amount: number; balance: number }
const PAY_MODES = ['CASH', 'CARD', 'FARWAN', 'CHEQUE']
const r2 = (n: number) => Math.round(n * 100) / 100

export function PayBillsButton({ reload }: { reload: () => void }) {
  const { rights } = useAuth()
  const [open, setOpen] = useState(false)
  if (!rights('/suppliers').can_add) return null
  return (
    <>
      <Button variant="secondary" icon={<HandCoins size={16} />} onClick={() => setOpen(true)}>Pay bills</Button>
      {open && <PayBillsModal onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload() }} />}
    </>
  )
}

function PayBillsModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const suppliers = useLookup('suppliers')
  const [supplierId, setSupplierId] = useState('')
  const [bills, setBills] = useState<Bill[] | null>(null)
  const [pay, setPay] = useState<Record<number, string>>({})
  const [toPay, setToPay] = useState('')
  const [mode, setMode] = useState('CASH')
  const [ref, setRef] = useState('')
  const [on, setOn] = useState(today())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setBills(null); setPay({}); setToPay(''); setError('')
    if (!supplierId) return
    http.get<Bill[]>('/supplier-payments/open-bills/', { params: { supplier_id: supplierId } })
      .then(setBills).catch((e: ApiError) => { setError(e.message); setBills([]) })
  }, [supplierId])

  const total = useMemo(() => r2(Object.values(pay).reduce((t, v) => t + (Number(v) || 0), 0)), [pay])
  const due = r2((bills ?? []).reduce((t, b) => t + Number(b.balance), 0))
  const toggle = (b: Bill) => setPay((p) => { const n = { ...p }; if (b.purchase_id in n) delete n[b.purchase_id]; else n[b.purchase_id] = String(b.balance); return n })
  /** spread an amount over the bills, oldest first */
  const spread = (v: string) => {
    setToPay(v)
    let left = Number(v) || 0
    const n: Record<number, string> = {}
    for (const b of bills ?? []) {
      if (left <= 0) break
      const a = r2(Math.min(left, Number(b.balance)))
      n[b.purchase_id] = String(a); left = r2(left - a)
    }
    setPay(n)
  }

  const submit = async () => {
    const rows = Object.entries(pay).map(([id, v]) => ({ purchase_id: Number(id), amount: Number(v) || 0 })).filter((r) => r.amount > 0)
    if (!rows.length) return setError('Tick the bills to pay.')
    const over = rows.find((r) => r.amount > Number(bills?.find((b) => b.purchase_id === r.purchase_id)?.balance ?? 0))
    if (over) return setError(`Purchase #${over.purchase_id}: amount is more than its balance.`)
    setBusy(true); setError('')
    try {
      const r = await http.post<{ voucher_no: string; total: number }>('/supplier-payments/pay-bills/', {
        supplier_id: Number(supplierId), bills: rows, tran_type: mode, tran_reference: ref.trim() || null, payment_date: on })
      toast.success(`${r.voucher_no}: paid ${money(r.total)} for ${rows.length} bill${rows.length === 1 ? '' : 's'}`)
      onDone()
    } catch (e) { setError((e as ApiError).message) } finally { setBusy(false) }
  }

  return (
    <Modal open size="lg" title="Pay supplier bills" onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="success" loading={busy} disabled={!total} onClick={submit} icon={<HandCoins size={16} />}>Pay {money(total)}</Button></>}>
      {error && <div className="form-error">{error}</div>}
      <div className="form-grid">
        <div className="field full"><label>Supplier<span className="req">*</span></label>
          <select className="select" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">{suppliers.loading ? 'Loading…' : 'Select supplier'}</option>
            {suppliers.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select></div>
      </div>
      {supplierId && (bills === null ? <div className="muted" style={{ marginTop: 14 }}>Loading bills…</div> : !bills.length
        ? <div className="cell-sub" style={{ marginTop: 14 }}>This supplier has no unpaid bills.</div> : (
        <>
          <div className="table-wrap" style={{ marginTop: 16 }}>
            <table className="table">
              <thead><tr><th /><th>Date</th><th>Purchase #</th><th>Supplier invoice #</th><th className="num">Bill amount</th><th className="num">Paid</th><th className="num">Balance</th><th className="num">Pay now</th></tr></thead>
              <tbody>{bills.map((b) => {
                const ticked = b.purchase_id in pay
                return (
                  <tr key={b.purchase_id}>
                    <td><input type="checkbox" checked={ticked} onChange={() => toggle(b)} aria-label={`Pay purchase ${b.purchase_id}`} /></td>
                    <td>{date(b.purchase_date)}</td><td>#{b.purchase_id}</td><td>{b.supplier_reference_no ?? '—'}</td>
                    <td className="num">{money(b.total_amount)}</td><td className="num">{money(b.paid_amount)}</td><td className="num"><b>{money(b.balance)}</b></td>
                    <td className="num"><input className="input" style={{ width: 110, textAlign: 'right' }} type="number" min="0" step="0.01" max={b.balance}
                      value={pay[b.purchase_id] ?? ''} placeholder="0.00" aria-label={`Amount for purchase ${b.purchase_id}`}
                      onChange={(e) => setPay((p) => ({ ...p, [b.purchase_id]: e.target.value }))} /></td>
                  </tr>
                )
              })}</tbody>
              <tfoot><tr><td /><td colSpan={5}><b>Total</b></td><td className="num"><b>{money(due)}</b></td><td className="num"><b>{money(total)}</b></td></tr></tfoot>
            </table>
          </div>
          <div className="form-grid" style={{ marginTop: 16 }}>
            <div className="field"><label>Amount to pay (spread oldest first)</label>
              <input className="input" type="number" min="0" step="0.01" value={toPay} placeholder="or tick bills above" onChange={(e) => spread(e.target.value)} /></div>
            <div className="field"><label>Date<span className="req">*</span></label><DateInput value={on} onChange={setOn} /></div>
            <div className="field"><label>Payment mode</label>
              <select className="select" value={mode} onChange={(e) => setMode(e.target.value)}>{PAY_MODES.map((m) => <option key={m}>{m}</option>)}</select></div>
            <div className="field"><label>Reference</label><input className="input" value={ref} placeholder="Cheque / Farwan ref" onChange={(e) => setRef(e.target.value)} /></div>
          </div>
        </>
      ))}
    </Modal>
  )
}
