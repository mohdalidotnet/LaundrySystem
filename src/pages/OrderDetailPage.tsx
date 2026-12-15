import { ArrowLeft, ArrowRight, Ban, CreditCard, Pencil, Printer, Truck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ReceiptModal } from '../components/ReceiptModal'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { DataGrid } from '../components/ui/DataGrid'
import { EmptyState, KV, Loader, PageHeader } from '../components/ui/Misc'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLookup } from '../hooks/useLookup'
import { http } from '../services/api'
import { ordersApi } from '../services/domain.service'
import type { ApiError, Order, OrderLine } from '../types'
import { date, dateTime, money, num, titleCase, today, uuid } from '../utils/format'
import { DateInput } from '../components/ui/DateInput'
import { flowIndex, ORDER_FLOW, ORDER_STATUS_LABEL } from '../utils/status'

const EDITABLE = ['COLLECTED_TAGGED', 'RECEIVED', 'WASHING']

function CollectModal({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: (o: Order) => void }) {
  const [amount, setAmount] = useState(String(order.balance))
  const [discount, setDiscount] = useState('')
  const [tran, setTran] = useState('CASH')
  const [ref, setRef] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [key] = useState(uuid)
  const credit = tran === 'CREDIT'
  const submit = async () => {
    if (credit) {
      // the customer pays later: the balance goes on their account (collected on Customer collection)
      setBusy(true)
      try { onDone(await http.post<Order>(`/orders/${order.order_id}/credit/`, {})) }
      catch (e) { setErr((e as ApiError).message) } finally { setBusy(false) }
      return
    }
    const n = Number(amount || 0)
    const d = Number(discount || 0)
    if (n < 0 || d < 0) return setErr('Amount and discount cannot be negative.')
    if (!(n + d > 0)) return setErr('Enter an amount or a discount.')
    if (n + d > Number(order.balance) + 0.001) return setErr(`Amount + discount exceed the balance of ${money(order.balance)}.`)
    setBusy(true)
    try { onDone(await ordersApi.collect(order.order_id, { amount: n, discount: d, tran_type: tran, tran_ref: ref || undefined, idempotency_key: key })) }
    catch (e) { setErr((e as ApiError).message) } finally { setBusy(false) }
  }
  return (
    <Modal open title={`Collect payment · ${order.order_no}`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="success" loading={busy} onClick={submit}>{credit ? `Put ${money(order.balance)} on credit` : `Collect ${money(Number(amount) || 0)}${Number(discount) > 0 ? ` + discount ${money(Number(discount))}` : ''}`}</Button></>}>
      {err && <div className="form-error">{err}</div>}
      <div className="hero" style={{ padding: 18, marginBottom: 18 }}><div style={{ position: 'relative', zIndex: 1 }}><div style={{ opacity: .85 }}>Balance due</div><h2 className="mono">{money(order.balance)}</h2></div></div>
      <div className="form-grid">
        <div className="field"><label>Amount<span className="req">*</span></label><input className="input" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></div>
        {!credit && <div className="field"><label>Discount</label><input className="input" type="number" min="0" step="0.01" placeholder="0.00" value={discount}
          onChange={(e) => {
            // the discount lowers what is left to collect: keep amount + discount = balance
            const d = e.target.value; setDiscount(d)
            setAmount(String(Math.max(0, Math.round((Number(order.balance) - Number(d || 0)) * 100) / 100)))
          }} /></div>}
        <div className="field"><label>Mode</label><select className="select" value={tran} onChange={(e) => setTran(e.target.value)}>{['CASH', 'CARD', 'FARWAN', 'CHEQUE', ...((order as Order & { credit_invoice?: unknown }).credit_invoice ? [] : ['CREDIT'])].map((t) => <option key={t}>{t}</option>)}</select></div>
        {credit && <div className="field full"><small>The customer pays later: the balance goes on their account as a credit invoice, collected on Customer collection.</small></div>}
        <div className="field full"><label>Reference</label><input className="input" placeholder="Farwan ref / card slip no." value={ref} onChange={(e) => setRef(e.target.value)} /></div>
      </div>
    </Modal>
  )
}

function DeliverModal({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: () => void }) {
  const drivers = useLookup('drivers')
  const vehicles = useLookup('vehicles')
  const [form, setForm] = useState({ driver_id: '', vehicle_id: '', delivery_status: 'DELIVERED', received_by_name: '', notes: '',
    assigned_date: today(), assigned_time: new Date().toTimeString().slice(0, 5) })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))
  const submit = async () => {
    if (form.delivery_status === 'DELIVERED' && !form.received_by_name.trim()) return setErr('Enter who received the order.')
    if (form.delivery_status === 'DELIVERED' && Number(order.balance) > 0 && !(order as Order & { credit_invoice?: unknown }).credit_invoice)
      return setErr(`Balance of ${money(order.balance)} is due. Collect the balance first: choose a mode (Cash, Card, Farwan, Cheque or Credit).`)
    if (form.driver_id && (!form.assigned_date || !form.assigned_time)) return setErr('Enter the assigned date and time.')
    setBusy(true)
    try {
      await http.post('/deliveries/', { order_id: order.order_id, driver_id: form.driver_id ? Number(form.driver_id) : null,
        vehicle_id: form.vehicle_id ? Number(form.vehicle_id) : null, delivery_status: form.delivery_status,
        received_by_name: form.received_by_name || null, notes: form.notes || null,
        assigned_date: form.driver_id ? form.assigned_date : null, assigned_time: form.driver_id ? form.assigned_time : null })
      onDone()
    } catch (e) { setErr((e as ApiError).message) } finally { setBusy(false) }
  }
  return (
    <Modal open title={`Deliver · ${order.order_no}`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit} icon={<Truck size={16} />}>Save delivery</Button></>}>
      {err && <div className="form-error">{err}</div>}
      {Number(order.balance) > 0 && <div className="form-error" style={{ background: 'var(--warning-bg)', color: 'var(--warning-text)' }}>Balance of {money(order.balance)} is still unpaid.</div>}
      <div className="form-grid">
        <div className="field"><label>Status</label><select className="select" value={form.delivery_status} onChange={(e) => set('delivery_status', e.target.value)}>
          <option value="DELIVERED">Delivered (handed over)</option><option value="OUT_FOR_DELIVERY">Out for delivery</option><option value="PENDING">Pending</option></select></div>
        <div className="field"><label>Received by{form.delivery_status === 'DELIVERED' && <span className="req">*</span>}</label><input className="input" value={form.received_by_name} onChange={(e) => set('received_by_name', e.target.value)} /></div>
        <div className="field"><label>Driver</label><select className="select" value={form.driver_id} onChange={(e) => set('driver_id', e.target.value)}><option value="">Counter handover</option>{drivers.options.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select></div>
        <div className="field"><label>Vehicle</label><select className="select" value={form.vehicle_id} onChange={(e) => set('vehicle_id', e.target.value)}><option value="">—</option>{vehicles.options.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select></div>
        {form.driver_id && <>
          <div className="field"><label>Assigned date<span className="req">*</span></label><DateInput value={form.assigned_date} onChange={(v) => set('assigned_date', v)} /></div>
          <div className="field"><label>Assigned time<span className="req">*</span></label><input type="time" className="input" value={form.assigned_time} onChange={(e) => set('assigned_time', e.target.value)} /></div>
        </>}
        <div className="field full"><label>Notes</label><textarea className="textarea" value={form.notes} onChange={(e) => set('notes', e.target.value)} /></div>
      </div>
    </Modal>
  )
}

export default function OrderDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { rights } = useAuth()
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [params, setParams] = useSearchParams()
  // a freshly saved order arrives with ?receipt=1 so its receipt opens right away
  const [modal, setModal] = useState<'collect' | 'deliver' | 'cancel' | 'receipt' | null>(() => (params.get('receipt') ? 'receipt' : null))
  const [busy, setBusy] = useState(false)
  /** payment receipt being shown */
  const [payReceipt, setPayReceipt] = useState<{ id: number; no: string } | null>(null)
  const [reason, setReason] = useState('')
  const r = rights('/orders')
  const canDeliver = rights('/deliveries').can_add

  const load = useCallback(() => ordersApi.get(id!).then(setOrder).catch((e: ApiError) => setError(e.message)), [id])
  useEffect(() => { void load() }, [load])

  if (error) return <div className="card"><EmptyState title="Order unavailable" message={error} action={<Button variant="secondary" onClick={() => navigate('/orders')}>Back to orders</Button>} /></div>
  if (!order) return <Loader />

  const idx = flowIndex(order.status)
  const closed = ['DELIVERED', 'CANCELLED'].includes(order.status)
  const next = !closed && idx >= 0 && idx < 3 ? ORDER_FLOW[idx + 1] : null
  const move = async (status: string, note?: string) => {
    setBusy(true)
    try {
      setOrder(await ordersApi.setStatus(order.order_id, status, note))
      toast.success('Status updated', ORDER_STATUS_LABEL[status])
      setModal(null)
    } catch (e) { toast.error('Could not update status', (e as ApiError).message) } finally { setBusy(false) }
  }

  const lineCols = [
    { key: 'item_name', header: 'Item', primary: true, render: (l: OrderLine) => <b>{l.item_name}</b> },
    { key: 'service_name', header: 'Service' },
    { key: 'nos', header: 'Qty', align: 'right' as const, render: (l: OrderLine) => num(l.nos, 3) },
    { key: 'unit_price', header: 'Rate', align: 'right' as const, render: (l: OrderLine) => money(l.unit_price) },
    { key: 'service_adjustment', header: 'Adj.', align: 'right' as const, hideOnMobile: true, render: (l: OrderLine) => money(l.service_adjustment) },
    { key: 'tax_amount', header: 'Tax', align: 'right' as const, render: (l: OrderLine) => `${money(l.tax_amount)} (${num(l.tax_percent, 2)}%)` },
    { key: 'cost', header: 'Amount', align: 'right' as const, render: (l: OrderLine) => <b className="mono">{money(l.cost)}</b> },
  ]

  return (
    <div className="fade-in">
      <PageHeader title={order.order_no} subtitle={<>Tag <b className="mono">{order.tag_code}</b> · {date(order.order_date)} · {order.inst_name} · {titleCase(order.service_mode)}</>}
        actions={<>
          <Button variant="secondary" icon={<ArrowLeft size={16} />} onClick={() => navigate('/orders')}>Orders</Button>
          <Button variant="secondary" icon={<Printer size={16} />} onClick={() => setModal('receipt')}>Print receipt</Button>
          {r.can_edit && EDITABLE.includes(order.status) && <Button variant="secondary" icon={<Pencil size={16} />} onClick={() => navigate(`/orders/${order.order_id}/edit`)}>Edit items</Button>}
        </>} />

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 14 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <Badge value={order.status} label={ORDER_STATUS_LABEL[order.status]} /><Badge value={order.payment_status} plain />
            {order.delivery_on && <span className="cell-sub">Due {date(order.delivery_on)}</span>}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {next && r.can_edit && <Button icon={<ArrowRight size={16} />} loading={busy} onClick={() => move(next)}>Move to {ORDER_STATUS_LABEL[next]}</Button>}
            {!closed && Number(order.balance) > 0 && r.can_add && <Button variant="success" icon={<CreditCard size={16} />} onClick={() => setModal('collect')}>Collect payment</Button>}
            {['READY_TO_DELIVER', 'PAYMENTS_DONE'].includes(order.status) && canDeliver && <Button variant="gradient" icon={<Truck size={16} />} onClick={() => setModal('deliver')}>Deliver</Button>}
            {!closed && r.can_edit && <Button variant="ghost" icon={<Ban size={16} />} onClick={() => setModal('cancel')} style={{ color: 'var(--danger-text)' }}>Cancel</Button>}
          </div>
        </div>
        {order.status !== 'CANCELLED' ? (
          <>
            <div className="progress-steps">{ORDER_FLOW.map((s, i) => <div key={s} className={`step ${i <= idx ? 'done' : ''}`} title={ORDER_STATUS_LABEL[s]} />)}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }} className="cell-sub">
              {ORDER_FLOW.map((s, i) => <span key={s} style={{ fontWeight: i === idx ? 700 : 400, color: i === idx ? 'var(--brand-600)' : undefined }}>{ORDER_STATUS_LABEL[s].split(' ')[0]}</span>)}
            </div>
          </>
        ) : <div className="form-error" style={{ margin: 0 }}>Cancelled: {order.cancelled_reason}</div>}
      </div>

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <div className="card span-2">
          <div className="card-head"><h3>Items</h3><span className="cell-sub">{order.total_item} line(s)</span></div>
          <DataGrid columns={lineCols} rows={order.details ?? []} rowKey={(l) => l.order_det_id} />
        </div>
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="card card-pad">
            <h3 style={{ fontSize: 15, marginBottom: 12 }}>Customer</h3>
            <KV items={[['Name', order.customer_name], ['Mobile', <span className="mono">{order.customer_mobile}</span>], ['Booking', order.booking_id ? `#${order.booking_id}` : '—']]} />
          </div>
          <div className="card card-pad">
            <div className="totals">
              <div><span className="muted">Items</span><span className="mono">{money(order.item_total)}</span></div>
              <div><span className="muted">Service adj.</span><span className="mono">{money(order.service_amount)}</span></div>
              <div><span className="muted">Tax</span><span className="mono">{money(order.tax_amount)}</span></div>
              <div className="grand"><span>Total</span><span className="mono">{money(order.total_due)}</span></div>
              {(() => { const d = (order.collections ?? []).filter((c) => c.active).reduce((s, c) => s + Number(c.discount_amount || 0), 0)
                return d > 0 ? <div><span className="muted">Discount</span><span className="mono">{money(d)}</span></div> : null })()}
              <div><span className="muted">Paid</span><span className="mono" style={{ color: 'var(--success-text)' }}>{money(order.advance)}</span></div>
              <div><b>Balance</b><b className="mono" style={{ color: Number(order.balance) > 0 ? 'var(--danger-text)' : 'var(--success-text)' }}>{money(order.balance)}</b></div>
              {order.status !== 'CANCELLED' && !!order.previous_unpaid?.count && <>
                <div title={order.previous_unpaid.orders.map((p) => `${p.order_no}: ${money(p.balance)}`).join(', ')}>
                  <span className="muted">Previous balance ({order.previous_unpaid.count} order{order.previous_unpaid.count === 1 ? '' : 's'})</span>
                  <span className="mono" style={{ color: 'var(--danger-text)' }}>{money(order.previous_unpaid.total)}</span></div>
                <div className="grand"><span>Total outstanding</span><span className="mono">{money(Math.max(Number(order.balance), 0) + Number(order.previous_unpaid.total))}</span></div>
              </>}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-3">
        <div className="card">
          <div className="card-head"><h3>Payments</h3></div>
          {order.collections?.length ? order.collections.map((c) => (
            <div key={c.collection_id} className="list-row" style={{ opacity: c.active ? 1 : 0.5 }}>
              <div><div className="cell-title">{c.receipt_no}</div><div className="cell-sub">{dateTime(c.collected_date)} · {c.tran_type}{Number(c.discount_amount) > 0 && ` · discount ${money(c.discount_amount)}`}{!c.active && ' · void'}</div></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <b className="mono">{money(c.collected_amount)}</b>
                <Button size="sm" variant="ghost" iconOnly icon={<Printer size={15} />} title="Invoice receipt" aria-label={`Print receipt ${c.receipt_no}`}
                  onClick={() => setPayReceipt({ id: c.collection_id, no: c.receipt_no })} />
              </div>
            </div>
          )) : <div className="card-pad muted">No payments yet.</div>}
        </div>
        <div className="card">
          <div className="card-head"><h3>Deliveries</h3></div>
          {order.deliveries?.length ? order.deliveries.map((d) => (
            <div key={d.delivery_id} className="list-row">
              <div><div className="cell-title">#{d.delivery_id} · {d.driver_name ?? 'Counter'}</div><div className="cell-sub">{dateTime(d.delivered_at ?? d.created_at)} · {d.received_by_name ?? '—'}</div></div>
              <Badge value={d.delivery_status} />
            </div>
          )) : <div className="card-pad muted">Not delivered yet.</div>}
        </div>
        <div className="card">
          <div className="card-head"><h3>Timeline</h3></div>
          <div className="card-pad">
            <ul className="timeline">
              {(order.history ?? []).slice().reverse().map((h) => (
                <li key={h.history_id}><span className="dot" /><b>{ORDER_STATUS_LABEL[h.status] ?? titleCase(h.status)}</b><div className="cell-sub">{dateTime(h.changed_at)}{h.note ? ` · ${h.note}` : ''}</div></li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {modal === 'receipt' && <ReceiptModal orderId={order.order_id} number={order.order_no} previousBalance={Number(order.previous_unpaid?.total ?? 0)} onClose={() => { setModal(null); if (params.get('receipt')) setParams({}, { replace: true }) }} />}
      {modal === 'collect' && <CollectModal order={order} onClose={() => setModal(null)} onDone={(o) => {
        setOrder(o); setModal(null); toast.success('Payment collected', money(o.advance))
        // open the receipt of the payment just taken (the newest active collection)
        const last = (o.collections ?? []).filter((c) => c.active).sort((a, b) => b.collection_id - a.collection_id)[0]
        if (last) setPayReceipt({ id: last.collection_id, no: last.receipt_no })
      }} />}
      {payReceipt && <ReceiptModal collectionId={payReceipt.id} number={payReceipt.no} onClose={() => setPayReceipt(null)} />}
      {modal === 'deliver' && <DeliverModal order={order} onClose={() => setModal(null)} onDone={() => { setModal(null); toast.success('Delivery saved'); void load() }} />}
      <Modal open={modal === 'cancel'} title={`Cancel ${order.order_no}?`} onClose={() => setModal(null)}
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Keep order</Button><Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={() => move('CANCELLED', reason)}>Cancel order</Button></>}>
        <p className="muted" style={{ marginTop: 0 }}>Orders with collected payments must have those payments voided first.</p>
        <div className="field"><label>Reason<span className="req">*</span></label><textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></div>
      </Modal>
    </div>
  )
}
