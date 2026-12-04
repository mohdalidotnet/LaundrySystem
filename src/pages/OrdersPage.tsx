import { CheckCheck, Columns3, List, Plus, RefreshCw, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { DateInput } from '../components/ui/DateInput'
import { DataGrid, Pagination, type Column } from '../components/ui/DataGrid'
import { EmptyState, Loader, PageHeader } from '../components/ui/Misc'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useList } from '../hooks/useList'
import { ordersApi } from '../services/domain.service'
import type { ApiError, Order } from '../types'
import { date, money } from '../utils/format'
import { ORDER_FLOW, ORDER_STATUS_LABEL, STATUS_COLORS } from '../utils/status'

const STATUS_CHIPS = [
  { value: '', label: 'All' },
  { value: 'COLLECTED_TAGGED,RECEIVED', label: 'New' },
  { value: 'WASHING', label: 'Washing' },
  { value: 'IRONING', label: 'Ironing' },
  { value: 'READY_TO_DELIVER', label: 'Ready' },
  { value: 'PAYMENTS_DONE', label: 'Paid' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export const orderColumns: Column<Order>[] = [
  { key: 'order_no', header: 'Order', primary: true, sortKey: 'order_id', render: (o) => (
    <div><div className="cell-title">{o.order_no} <span className="badge b-slate plain mono" style={{ height: 20 }}>{o.tag_code}</span></div><div className="cell-sub">{date(o.order_date)} · {o.total_item} line(s)</div></div>) },
  { key: 'customer_name', header: 'Customer', render: (o) => <div><div style={{ fontWeight: 500 }}>{o.customer_name}</div><div className="cell-sub mono">{o.customer_mobile}</div></div> },
  { key: 'inst_name', header: 'Branch', hideOnMobile: true },
  { key: 'status', header: 'Status', sortKey: 'status', render: (o) => <Badge value={o.status} label={ORDER_STATUS_LABEL[o.status]} /> },
  { key: 'payment_status', header: 'Payment', render: (o) => <Badge value={o.payment_status} plain /> },
  { key: 'total_due', header: 'Total', align: 'right', sortKey: 'total_due', render: (o) => <b className="mono">{money(o.total_due)}</b> },
  { key: 'balance', header: 'Balance', align: 'right', sortKey: 'balance', render: (o) => <span className="mono" style={{ color: Number(o.balance) > 0 ? 'var(--danger-text)' : 'var(--success-text)', fontWeight: 600 }}>{money(o.balance)}</span> },
  { key: 'delivery_on', header: 'Due', sortKey: 'delivery_on', hideOnMobile: true, render: (o) => date(o.delivery_on) },
]

/** Statuses an order can be moved to from the list (delivery has its own screen). */
const BULK_TARGETS = ['WASHING', 'IRONING', 'READY_TO_DELIVER', 'CANCELLED']
const CLOSED = ['DELIVERED', 'CANCELLED']
type BulkResult = { updated: { order_id: number; order_no: string }[]; failed: { order_id: number; order_no: string | null; error: string }[] }

/** Confirm a status change for the selected orders, then show what was updated and what was skipped. */
function BulkStatusModal({ orders, status, onClose, onDone }: { orders: Order[]; status: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [result, setResult] = useState<BulkResult | null>(null)
  const cancel = status === 'CANCELLED'
  const label = ORDER_STATUS_LABEL[status]
  const submit = async () => {
    if (cancel && !note.trim()) return setErr('Enter the cancellation reason.')
    setBusy(true); setErr(null)
    try {
      const r = await ordersApi.bulkStatus(orders.map((o) => o.order_id), status, note.trim() || undefined)
      if (r.updated.length) toast.success(`${r.updated.length} order(s) moved to ${label}`)
      if (r.failed.length) setResult(r)
      else onDone()
    } catch (e) { setErr((e as ApiError).message) } finally { setBusy(false) }
  }
  if (result) {
    return (
      <Modal open title="Some orders were not updated" onClose={onDone} footer={<Button onClick={onDone}>OK</Button>}>
        <p className="muted" style={{ marginTop: 0 }}>{result.updated.length} updated · {result.failed.length} skipped</p>
        <div className="bulk-fail-list">
          {result.failed.map((f) => <div key={f.order_id}><b className="mono">{f.order_no ?? `#${f.order_id}`}</b><span>{f.error}</span></div>)}
        </div>
      </Modal>
    )
  }
  return (
    <Modal open title={`Move ${orders.length} order(s) to ${label}?`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Back</Button>
        <Button variant={cancel ? 'danger' : 'primary'} loading={busy} onClick={submit}>{cancel ? 'Cancel orders' : `Move to ${label}`}</Button></>}>
      {err && <div className="form-error">{err}</div>}
      <div className="bulk-order-list">
        {orders.map((o) => <div key={o.order_id}><span><b className="mono">{o.order_no}</b> · {o.customer_name}</span><Badge value={o.status} label={ORDER_STATUS_LABEL[o.status]} /></div>)}
      </div>
      <p className="cell-sub">Orders can only move forward. Any that can't move (or, when cancelling, that have payments) are skipped and listed afterwards.</p>
      <div className="field"><label>{cancel ? 'Reason' : 'Note'}{cancel && <span className="req">*</span>}</label>
        <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder={cancel ? 'Why are these orders cancelled?' : 'Optional – saved in each order\'s timeline'} /></div>
    </Modal>
  )
}

function Board() {
  const navigate = useNavigate()
  const [cols, setCols] = useState<Record<string, Order[]> | null>(null)
  useEffect(() => { ordersApi.board().then(setCols).catch(() => setCols({})) }, [])
  if (!cols) return <Loader />
  return (
    <div className="board">
      {ORDER_FLOW.slice(0, 5).map((s) => (
        <div key={s} className="board-col">
          <h4><span><span className="legend-dot" style={{ background: STATUS_COLORS[s] }} />{ORDER_STATUS_LABEL[s]}</span><span className="badge b-slate plain">{cols[s]?.length ?? 0}</span></h4>
          {(cols[s] ?? []).map((o) => (
            <div key={o.order_id} className="board-card" onClick={() => navigate(`/orders/${o.order_id}`)}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{o.order_no}</b><span className="mono cell-sub">{o.tag_code}</span></div>
              <div className="cell-sub" style={{ margin: '4px 0 8px' }}>{o.customer_name}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Badge value={o.payment_status} plain /><b className="mono">{money(o.total_due)}</b>
              </div>
            </div>
          ))}
          {!cols[s]?.length && <div className="cell-sub" style={{ textAlign: 'center', padding: 20 }}>Empty</div>}
        </div>
      ))}
    </div>
  )
}

export default function OrdersPage() {
  const navigate = useNavigate()
  const { rights } = useAuth()
  const [view, setView] = useState<'list' | 'board'>('list')
  const list = useList<Order>('orders', { ordering: '-order_id' })
  const canEdit = rights('/orders').can_edit
  /** selected orders, kept across pages and filters until cleared or updated */
  const [picked, setPicked] = useState<Map<number, Order>>(new Map())
  const [target, setTarget] = useState('')
  const [confirming, setConfirming] = useState(false)
  const selected = useMemo(() => new Set<string | number>(picked.keys()), [picked])
  const onSelectedChange = (next: Set<string | number>) => setPicked((prev) => {
    const m = new Map<number, Order>()
    for (const k of next) { const id = Number(k); const o = prev.get(id) ?? list.rows.find((r) => r.order_id === id); if (o) m.set(id, o) }
    return m
  })
  const clear = () => { setPicked(new Map()); setTarget('') }

  return (
    <div className="fade-in">
      <PageHeader title="Orders" subtitle="Track every order from tagging to delivery"
        actions={<>
          <div className="tabs" style={{ margin: 0 }}>
            <button className={`tab ${view === 'list' ? 'active' : ''}`} onClick={() => setView('list')}><List size={15} />List</button>
            <button className={`tab ${view === 'board' ? 'active' : ''}`} onClick={() => setView('board')}><Columns3 size={15} />Board</button>
          </div>
          {rights('/orders').can_add && <Button variant="gradient" icon={<Plus size={16} />} onClick={() => navigate('/orders/new')}>New order</Button>}
        </>} />
      {view === 'board' ? <Board /> : (
        <div className="card">
          <div className="toolbar">
            <div className="input-icon search"><Search size={16} />
              <input className="input" placeholder="Order no, tag, customer, mobile…" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
            </div>
            <select className="select" value={String(list.filters.payment_status ?? '')} onChange={(e) => list.setFilter('payment_status', e.target.value)} aria-label="Payment">
              <option value="">Any payment</option><option value="UNPAID">Unpaid</option><option value="PARTIAL">Partial</option><option value="PAID">Paid</option>
            </select>
            <DateInput style={{ width: 150 }} value={String(list.filters.order_date_from ?? '')} onChange={(v) => list.setFilter('order_date_from', v)} aria-label="From date" />
            <DateInput style={{ width: 150 }} value={String(list.filters.order_date_to ?? '')} onChange={(v) => list.setFilter('order_date_to', v)} aria-label="To date" />
            <Button variant="secondary" iconOnly icon={<RefreshCw size={16} />} onClick={() => list.reload()} aria-label="Refresh" />
          </div>
          <div className="toolbar chips" style={{ paddingTop: 10, paddingBottom: 10 }}>
            {STATUS_CHIPS.map((c) => (
              <button key={c.label} className={`chip ${String(list.filters.status ?? '') === c.value ? 'active' : ''}`} onClick={() => list.setFilter('status', c.value)}>{c.label}</button>
            ))}
          </div>
          {canEdit && picked.size > 0 && (
            <div className="bulk-bar" role="region" aria-label="Selected orders">
              <b>{picked.size} selected</b>
              <select className="select" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="New status">
                <option value="">Change status to…</option>
                {BULK_TARGETS.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABEL[s]}</option>)}
              </select>
              <Button icon={<CheckCheck size={16} />} disabled={!target} onClick={() => setConfirming(true)}>Update status</Button>
              <Button variant="ghost" icon={<X size={16} />} onClick={clear}>Clear</Button>
            </div>
          )}
          <DataGrid columns={orderColumns} rows={list.rows} rowKey={(o) => o.order_id} loading={list.loading} ordering={list.ordering}
            selected={canEdit ? selected : undefined} onSelectedChange={canEdit ? onSelectedChange : undefined} canSelect={(o) => !CLOSED.includes(o.status)}
            onSort={list.toggleOrdering} onRowClick={(o) => navigate(`/orders/${o.order_id}`)}
            empty={<EmptyState title="No orders found" message="Create an order or adjust the filters." />} />
          {list.data && <Pagination page={list.page} totalPages={list.data.total_pages} count={list.data.count} pageSize={list.pageSize} onPage={list.setPage} onPageSize={list.setPageSize} />}
        </div>
      )}
      {confirming && <BulkStatusModal orders={[...picked.values()]} status={target} onClose={() => setConfirming(false)}
        onDone={() => { setConfirming(false); clear(); list.reload() }} />}
    </div>
  )
}
