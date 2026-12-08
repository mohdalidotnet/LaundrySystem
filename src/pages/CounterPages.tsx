/* Counter screens: Customer collection (credit invoices) and House driver commission. */
import { BookOpenText, HandCoins, Percent, Printer, ReceiptText, RefreshCw, Search, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { ResourceConfig } from '../components/crud/types'
import { CustomerPicker } from '../components/CustomerPicker'
import { ReceiptModal } from '../components/ReceiptModal'
import { Badge } from '../components/ui/Badge'
import { DateInput } from '../components/ui/DateInput'
import { Button } from '../components/ui/Button'
import { DataGrid } from '../components/ui/DataGrid'
import { EmptyState } from '../components/ui/Misc'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { http } from '../services/api'
import type { ApiError, Option, Row } from '../types'
import { date, money, uuid } from '../utils/format'
import { TabbedPage } from './TabbedPage'

const PAY_MODES = ['CASH', 'CARD', 'FARWAN', 'CHEQUE']
const r2 = (n: number) => Math.round(n * 100) / 100
const cell = (main: React.ReactNode, sub?: React.ReactNode) => <div><div className="cell-title">{main}</div>{sub && <div className="cell-sub">{sub}</div>}</div>
type Page<T> = T[] | { results: T[] }
const rowsOf = <T,>(p: Page<T>) => (Array.isArray(p) ? p : p.results)

/* ================================================================== Customer collection */
interface Invoice { invoice_id: number; invoice_no: string; order_id: number; order_no: string; invoice_date: string; due_date: string | null; invoice_amount: number; paid_amount: number; balance: number; status: string }
interface CreditCustomer { customer_id: number; customer_name: string; mobile: string; invoices: number; outstanding: number; oldest: string }

const INVOICE_STATUS = ['OPEN', 'PARTIAL', 'PAID', 'CANCELLED'].map((v) => ({ value: v, label: v.charAt(0) + v.slice(1).toLowerCase() }))

export const customerInvoicesConfig: ResourceConfig = {
  title: 'Credit invoices', singular: 'Credit invoice', subtitle: 'Orders sold on credit (act_customer_invoices)',
  endpoint: 'customer-invoices', idKey: 'invoice_id', screen: '/customer-collections', canCreate: false, canEdit: false, canDelete: false,
  defaultOrdering: '-invoice_id', label: (r) => r.invoice_no, searchPlaceholder: 'Invoice, order no, customer…',
  chips: { name: 'status', options: INVOICE_STATUS }, dateFilter: { column: 'invoice_date', label: 'Invoice date' },
  columns: [
    { key: 'invoice_no', header: 'Invoice', primary: true, sortKey: 'invoice_id', render: (r) => cell(r.invoice_no, date(r.invoice_date)) },
    { key: 'customer_name', header: 'Customer' },
    { key: 'order_no', header: 'Order' },
    { key: 'invoice_amount', header: 'Amount', align: 'right', sortKey: 'invoice_amount', render: (r) => money(r.invoice_amount) },
    { key: 'paid_amount', header: 'Paid', align: 'right', hideOnMobile: true, render: (r) => money(r.paid_amount) },
    { key: 'balance', header: 'Balance', align: 'right', sortKey: 'balance', render: (r) => <b className="mono">{money(r.balance)}</b> },
    { key: 'status', header: 'Status', render: (r) => <Badge value={r.status} /> },
  ],
  fields: [],
}

function CreditDue() {
  const [params, setParams] = useSearchParams()
  const showLedger = (id: number | string) => { const n = new URLSearchParams(params); n.set('tab', 'ledger'); n.set('customer', String(id)); setParams(n) }
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<CreditCustomer[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Option | null>(null)

  const load = useCallback(() => {
    setError(''); setRows(null)
    http.get<CreditCustomer[]>('/customer-invoices/customers/', { params: { search: q.trim() || undefined } })
      .then(setRows).catch((e: ApiError) => { setError(e.message); setRows([]) })
  }, [q])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])
  const total = r2((rows ?? []).reduce((t, r) => t + Number(r.outstanding), 0))

  return (
    <div className="card">
      <div className="toolbar">
        <div className="input-icon search"><Search size={16} />
          <input className="input" placeholder="Search customers with credit (name or mobile)" aria-label="Search customers with credit" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div style={{ minWidth: 260, flex: 1 }} title="Find any customer to collect from">
          <CustomerPicker value={null} allowAdd={false} onChange={(o) => o && setOpen(o)} />
        </div>
        <Button variant="secondary" iconOnly onClick={load} aria-label="Refresh" icon={<RefreshCw size={16} />} />
      </div>
      {rows && rows.length > 0 && <div className="cell-sub" style={{ padding: '8px 16px' }}>{rows.length} customers · <b>{money(total)}</b> on credit · pick a customer above to collect from anyone</div>}
      {error && <div className="form-error" style={{ margin: 16 }}>{error}</div>}
      <DataGrid<CreditCustomer>
        rows={rows ?? []} loading={rows === null} rowKey={(r) => r.customer_id}
        onRowClick={(r) => setOpen({ value: r.customer_id, label: `${r.customer_name} · ${r.mobile}` })}
        empty={<EmptyState icon={<HandCoins size={24} />} title="No credit due" message="Credit sales show here until they are paid." />}
        columns={[
          { key: 'customer_name', header: 'Customer', primary: true, render: (r) => cell(r.customer_name, r.mobile) },
          { key: 'invoices', header: 'Open invoices', align: 'right' },
          { key: 'oldest', header: 'Latest invoice', render: (r) => date(r.oldest) },
          { key: 'outstanding', header: 'Outstanding', align: 'right', render: (r) => <b className="mono">{money(r.outstanding)}</b> },
        ]}
        actions={(r) => <>
          <Button size="sm" variant="ghost" icon={<BookOpenText size={15} />} onClick={() => showLedger(r.customer_id)}>Ledger</Button>
          <Button size="sm" variant="success" icon={<HandCoins size={15} />} onClick={() => setOpen({ value: r.customer_id, label: `${r.customer_name} · ${r.mobile}` })}>Collect</Button>
        </>}
      />
      {open && <CollectCreditModal customer={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load() }} />}
    </div>
  )
}

/** Receive money from a customer against their open credit invoices (oldest first, or the ticked ones). */
function CollectCreditModal({ customer, onClose, onDone }: { customer: Option; onClose: () => void; onDone: () => void }) {
  const { rights } = useAuth()
  const toast = useToast()
  const [invoices, setInvoices] = useState<Invoice[] | null>(null)
  const [picked, setPicked] = useState<Set<string | number>>(new Set())
  const [amount, setAmount] = useState('')
  const [discount, setDiscount] = useState('')
  const [mode, setMode] = useState('CASH')
  const [ref, setRef] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [idem] = useState(uuid)
  const [receipts, setReceipts] = useState<Row[] | null>(null)
  const [printing, setPrinting] = useState<Row | null>(null)
  const name = String(customer.label).split(' · ')[0]

  useEffect(() => {
    http.get<Page<Invoice>>('/customer-invoices/', { params: { customer_id: customer.value, open: 1, ordering: 'invoice_date', page_size: 200 } })
      .then((p) => { const r = rowsOf(p); setInvoices(r); setAmount(String(r2(r.reduce((t, i) => t + Number(i.balance), 0)))) })
      .catch((e: ApiError) => { setError(e.message); setInvoices([]) })
  }, [customer.value])

  const chosen = useMemo(() => (invoices ?? []).filter((i) => !picked.size || picked.has(i.invoice_id)), [invoices, picked])
  const due = r2(chosen.reduce((t, i) => t + Number(i.balance), 0))
  const pick = (next: Set<string | number>) => {
    setPicked(next)
    const sel = (invoices ?? []).filter((i) => !next.size || next.has(i.invoice_id))
    setAmount(String(Math.max(0, r2(sel.reduce((t, i) => t + Number(i.balance), 0) - Number(discount || 0)))))
  }

  const submit = async () => {
    const n = Number(amount || 0)
    const d = Number(discount || 0)
    if (n < 0 || d < 0) return setError('Amount and discount cannot be negative.')
    if (!(n + d > 0)) return setError('Enter the amount received or a discount.')
    if (n + d > due + 0.001) return setError(`Only ${money(due)} is due on the chosen invoices.`)
    setBusy(true); setError('')
    try {
      const r = await http.post<{ collections: Row[] }>('/customer-invoices/collect/', {
        customer_id: Number(customer.value), amount: n, discount: d, tran_type: mode, tran_ref: ref.trim() || null,
        invoice_ids: [...picked].map(Number), idempotency_key: idem })
      setReceipts(r.collections)
      toast.success(`Collected ${money(n)}${d > 0 ? ` · discount ${money(d)}` : ''}`, name)
    } catch (e) { setError((e as ApiError).message) } finally { setBusy(false) }
  }

  if (receipts) {
    return (
      <Modal open title={`Payment received · ${name}`} onClose={onDone} footer={<Button onClick={onDone}>Done</Button>}>
        <div className="hero" style={{ padding: 18, marginBottom: 18 }}><div style={{ position: 'relative', zIndex: 1 }}><div style={{ opacity: .85 }}>{mode}{Number(discount) > 0 && ` · discount ${money(Number(discount))}`}</div><h2 className="mono">{money(Number(amount) || 0)}</h2></div></div>
        <DataGrid<Row> rows={receipts} rowKey={(c) => c.collection_id}
          columns={[{ key: 'receipt_no', header: 'Receipt', primary: true }, { key: 'order_no', header: 'Order' },
            { key: 'discount_amount', header: 'Discount', align: 'right', render: (c) => (Number(c.discount_amount) > 0 ? money(c.discount_amount) : '—') },
            { key: 'collected_amount', header: 'Amount', align: 'right', render: (c) => money(c.collected_amount) }]}
          actions={(c) => <Button size="sm" variant="ghost" icon={<Printer size={15} />} onClick={() => setPrinting(c)}>Print</Button>} />
        {printing && <ReceiptModal collectionId={Number(printing.collection_id)} number={String(printing.receipt_no)} onClose={() => setPrinting(null)} />}
      </Modal>
    )
  }
  const canCollect = rights('/customer-collections').can_add
  return (
    <Modal open size="lg" title={`Customer collection · ${customer.label}`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button>
        {canCollect && !!invoices?.length && <Button variant="success" loading={busy} onClick={submit} icon={<HandCoins size={16} />}>Collect {money(Number(amount) || 0)}{Number(discount) > 0 && ` + discount ${money(Number(discount))}`}</Button>}</>}>
      {error && <div className="form-error">{error}</div>}
      {invoices === null ? <div className="muted">Loading invoices…</div> : !invoices.length
        ? <EmptyState icon={<ReceiptText size={24} />} title="No credit due" message="This customer has no open credit invoices." /> : (
        <>
          <p className="cell-sub" style={{ marginTop: 0 }}>Tick invoices to settle only those; otherwise the oldest are settled first.</p>
          <DataGrid<Invoice> rows={invoices} rowKey={(i) => i.invoice_id} selected={picked} onSelectedChange={pick}
            columns={[
              { key: 'invoice_no', header: 'Invoice', primary: true, render: (i) => cell(i.invoice_no, date(i.invoice_date)) },
              { key: 'order_no', header: 'Order' },
              { key: 'invoice_amount', header: 'Amount', align: 'right', render: (i) => money(i.invoice_amount) },
              { key: 'paid_amount', header: 'Paid', align: 'right', render: (i) => money(i.paid_amount) },
              { key: 'balance', header: 'Balance', align: 'right', render: (i) => <b className="mono">{money(i.balance)}</b> },
            ]} />
          <div className="form-grid" style={{ marginTop: 16 }}>
            <div className="field"><label>Amount received (due {money(due)})<span className="req">*</span></label>
              <input className="input" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <div className="field"><label>Discount</label>
              <input className="input" type="number" min="0" step="0.01" placeholder="0.00" value={discount} onChange={(e) => {
                // the discount lowers what is left to collect: amount = due − discount
                const d = e.target.value; setDiscount(d)
                setAmount(String(Math.max(0, r2(due - Number(d || 0)))))
              }} /></div>
            <div className="field"><label>Mode</label>
              <select className="select" value={mode} onChange={(e) => setMode(e.target.value)}>{PAY_MODES.map((m) => <option key={m}>{m}</option>)}</select></div>
            {mode !== 'CASH' && <div className="field full"><label>Reference</label>
              <input className="input" value={ref} placeholder="Card / Farwan / cheque ref" onChange={(e) => setRef(e.target.value)} /></div>}
          </div>
        </>
      )}
    </Modal>
  )
}

/* ------------------------------------------------------------------ customer ledger */
interface LedgerRow { sl_no: number; date: string; kind: 'ORDER' | 'PAYMENT'; order_id: number | null; order_no: string | null; ref: string | null; due_amount: number; collected_amount: number; balance: number }
interface Ledger { customer_id: number; customer_name: string; mobile: string; opening_balance: number; rows: LedgerRow[]; total_due: number; total_collected: number; closing_balance: number }

/** Customer ledger: Sl no, date, order #, due amount, collected amount and running balance for one customer. */
function CustomerLedger() {
  const [params, setParams] = useSearchParams()
  const customerId = params.get('customer') ?? ''
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [data, setData] = useState<Ledger | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [collect, setCollect] = useState(false)
  const pickCustomer = (id: string) => { const n = new URLSearchParams(params); if (id) n.set('customer', id); else n.delete('customer'); setParams(n) }

  const load = useCallback(() => {
    if (!customerId) { setData(null); return }
    setLoading(true); setError('')
    http.get<Ledger>('/customer-invoices/ledger/', { params: { customer_id: customerId, date_from: from || undefined, date_to: to || undefined } })
      .then(setData).catch((e: ApiError) => { setError(e.message); setData(null) }).finally(() => setLoading(false))
  }, [customerId, from, to])
  useEffect(load, [load])

  const picked: Option | null = customerId ? { value: customerId, label: data ? `${data.customer_name} · ${data.mobile}` : `Customer #${customerId}` } : null
  const rows: LedgerRow[] = data ? [
    ...(from ? [{ sl_no: 0, date: from, kind: 'ORDER', order_id: null, order_no: null, ref: 'Opening balance', due_amount: 0, collected_amount: 0, balance: data.opening_balance } as LedgerRow] : []),
    ...data.rows,
  ] : []

  return (
    <div className="card">
      <div className="toolbar">
        <div style={{ minWidth: 280, flex: 1 }}>
          <CustomerPicker value={picked} allowAdd={false} onChange={(o) => pickCustomer(o ? String(o.value) : '')} />
        </div>
        <div className="date-range" role="group" aria-label="Ledger date range">
          <label><span>From</span><DateInput value={from} max={to || undefined} onChange={setFrom} aria-label="From date" /></label>
          <label><span>To</span><DateInput value={to} min={from || undefined} onChange={setTo} aria-label="To date" /></label>
          {(from || to) && <Button variant="ghost" size="sm" onClick={() => { setFrom(''); setTo('') }}>Clear dates</Button>}
        </div>
        <Button variant="secondary" iconOnly onClick={load} aria-label="Refresh" icon={<RefreshCw size={16} />} />
      </div>
      {error && <div className="form-error" style={{ margin: 16 }}>{error}</div>}
      {!customerId ? <EmptyState icon={<Search size={24} />} title="Search a customer" message="Type a name or mobile number above to see their ledger." /> : (
        <>
          <DataGrid<LedgerRow> rows={rows} loading={loading} rowKey={(r) => `${r.kind}-${r.sl_no}-${r.ref ?? r.order_id}`}
            empty={<EmptyState icon={<BookOpenText size={24} />} title="No entries" message="No orders or payments for this customer in this period." />}
            columns={[
              { key: 'sl_no', header: 'Sl no', align: 'right', width: 70, render: (r) => (r.sl_no ? r.sl_no : '') },
              { key: 'date', header: 'Date', render: (r) => date(r.date) },
              { key: 'order_no', header: 'Order #', primary: true, render: (r) => cell(r.order_no ?? <i>{r.ref}</i>, r.order_no ? (r.kind === 'PAYMENT' ? `Payment ${r.ref ?? ''}` : 'Order') : undefined) },
              { key: 'due_amount', header: 'Due amount', align: 'right', render: (r) => (Number(r.due_amount) ? money(r.due_amount) : '') },
              { key: 'collected_amount', header: 'Collected amount', align: 'right', render: (r) => (Number(r.collected_amount) ? money(r.collected_amount) : '') },
              { key: 'balance', header: 'Balance', align: 'right', render: (r) => <b className="mono">{money(r.balance)}</b> },
            ]} />
          {data && (
            <div className="ledger-total">
              {from && <span>Opening <b className="mono">{money(data.opening_balance)}</b></span>}
              <span>Due <b className="mono">{money(data.total_due)}</b></span>
              <span>Collected <b className="mono">{money(data.total_collected)}</b></span>
              <span>Balance <b className="mono">{money(data.closing_balance)}</b></span>
              <span style={{ flex: 1 }} />
              <Button variant="success" size="sm" icon={<HandCoins size={15} />} onClick={() => setCollect(true)}>Collect</Button>
            </div>
          )}
        </>
      )}
      {collect && picked && <CollectCreditModal customer={picked} onClose={() => setCollect(false)} onDone={() => { setCollect(false); load() }} />}
    </div>
  )
}

export function CustomerCollectionPage() {
  return <TabbedPage title="Customer collection" subtitle="Collect payments against credit invoices"
    tabs={[
      { key: 'due', label: 'Credit due', icon: <HandCoins size={15} />, render: () => <CreditDue /> },
      { key: 'ledger', label: 'Customer ledger', icon: <BookOpenText size={15} />, render: () => <CustomerLedger /> },
      { key: 'invoices', label: 'All credit invoices', icon: <ReceiptText size={15} />, config: customerInvoicesConfig },
    ]} />
}

/* ================================================================== House driver commission */
interface HouseDriver { customer_id: number; customer_name: string; mobile: string; pending_orders: number; pending_amount: number; last_upto_order_id: number | null; commission_given: number; orders_commissioned: number }

export const commissionsConfig: ResourceConfig = {
  title: 'Commission given', singular: 'Commission', subtitle: 'Vouchers given to house drivers (act_driver_commissions)',
  endpoint: 'driver-commissions', idKey: 'commission_id', screen: '/driver-commissions', canCreate: false, canEdit: false,
  deleteLabel: 'Void', defaultOrdering: '-commission_id', label: (r) => r.voucher_no, searchPlaceholder: 'Voucher, house driver, reference…',
  dateFilter: { column: 'commission_date', label: 'Date' },
  filters: [{ name: 'tran_type', label: 'Modes', options: PAY_MODES.map((v) => ({ value: v, label: v })) }],
  columns: [
    { key: 'voucher_no', header: 'Voucher', primary: true, sortKey: 'commission_id', render: (r) => cell(r.voucher_no, date(r.commission_date)) },
    { key: 'customer_name', header: 'House driver' },
    { key: 'order_count', header: 'Orders', render: (r) => cell(`${r.order_count} orders`, `#${r.from_order_id} – #${r.upto_order_id}`) },
    { key: 'order_amount', header: 'Order value', align: 'right', hideOnMobile: true, render: (r) => money(r.order_amount) },
    { key: 'commission_amount', header: 'Commission', align: 'right', sortKey: 'commission_amount',
      render: (r) => cell(<span className="mono">{money(r.commission_amount)}</span>, r.commission_percent ? `${Number(r.commission_percent)}%` : undefined) },
    { key: 'tran_type', header: 'Mode', render: (r) => <>{r.tran_type}{r.tran_ref ? ` · ${r.tran_ref}` : ''}</> },
    { key: 'active', header: 'Status', render: (r) => <span className={`badge ${r.active ? 'b-green' : 'b-slate'}`}>{r.active ? 'Given' : 'Void'}</span> },
  ],
  fields: [{ name: 'active', label: 'Active', type: 'switch' }],
}

function HouseDrivers() {
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<HouseDriver[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<HouseDriver | null>(null)
  const load = useCallback(() => {
    setError(''); setRows(null)
    http.get<HouseDriver[]>('/driver-commissions/drivers/', { params: { search: q.trim() || undefined } })
      .then(setRows).catch((e: ApiError) => { setError(e.message); setRows([]) })
  }, [q])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])
  return (
    <div className="card">
      <div className="toolbar">
        <div className="input-icon search"><Search size={16} />
          <input className="input" placeholder="Name or mobile" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Button variant="secondary" iconOnly onClick={load} aria-label="Refresh" icon={<RefreshCw size={16} />} />
      </div>
      {error && <div className="form-error" style={{ margin: 16 }}>{error}</div>}
      <DataGrid<HouseDriver>
        rows={rows ?? []} loading={rows === null} rowKey={(r) => r.customer_id} onRowClick={setOpen}
        empty={<EmptyState icon={<Percent size={24} />} title="No house drivers" message="Set a customer's nature to House driver on the Customers screen." />}
        columns={[
          { key: 'customer_name', header: 'House driver', primary: true, render: (d) => cell(d.customer_name, d.mobile) },
          { key: 'pending_orders', header: 'Since last commission', render: (d) => d.pending_orders
            ? cell(<span className="badge b-amber">{d.pending_orders} new orders</span>, money(d.pending_amount))
            : <span className="badge b-green">Up to date</span> },
          { key: 'commission_given', header: 'Given so far', align: 'right', render: (d) => cell(<span className="mono">{money(d.commission_given)}</span>, `${d.orders_commissioned} orders`) },
          { key: 'last_upto_order_id', header: 'Given up to', hideOnMobile: true, render: (d) => (d.last_upto_order_id ? `Order #${d.last_upto_order_id}` : '—') },
        ]}
        actions={(d) => <Button size="sm" icon={<Percent size={15} />} onClick={() => setOpen(d)}>Give</Button>}
      />
      {open && <CommissionModal driver={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load() }} />}
    </div>
  )
}

function CommissionModal({ driver, onClose, onDone }: { driver: HouseDriver; onClose: () => void; onDone: () => void }) {
  const { rights } = useAuth()
  const toast = useToast()
  const [orders, setOrders] = useState<Row[] | null>(null)
  const [upto, setUpto] = useState<number | null>(null)
  const [percent, setPercent] = useState('')
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState('CASH')
  const [ref, setRef] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    http.get<{ orders: Row[] }>('/driver-commissions/orders/', { params: { customer_id: driver.customer_id } })
      .then((r) => { setOrders(r.orders); setUpto(r.orders.at(-1)?.order_id ?? null) })
      .catch((e: ApiError) => { setError(e.message); setOrders([]) })
  }, [driver.customer_id])
  const covered = (orders ?? []).filter((o) => upto !== null && o.order_id <= upto)
  const base = r2(covered.reduce((t, o) => t + Number(o.total_due), 0))
  useEffect(() => { if (percent !== '' && !Number.isNaN(Number(percent))) setAmount(String(r2((base * Number(percent)) / 100))) }, [base, percent])

  const submit = async () => {
    if (!covered.length) return setError('No orders to give commission for.')
    if (!(Number(amount) > 0)) return setError('Enter the commission amount.')
    setBusy(true); setError('')
    try {
      const c = await http.post<Row>('/driver-commissions/', { customer_id: driver.customer_id, upto_order_id: upto, commission_amount: Number(amount),
        commission_percent: percent === '' ? null : Number(percent), tran_type: mode, tran_ref: ref.trim() || null, notes: notes.trim() || null })
      toast.success(`${c.voucher_no}: ${money(c.commission_amount)} for ${c.order_count} orders`, driver.customer_name)
      onDone()
    } catch (e) { setError((e as ApiError).message) } finally { setBusy(false) }
  }
  const canGive = rights('/driver-commissions').can_add
  return (
    <Modal open size="lg" title={`Commission · ${driver.customer_name}`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button>
        {canGive && covered.length > 0 && <Button loading={busy} onClick={submit} icon={<Percent size={16} />}>Give {money(Number(amount) || 0)} for {covered.length} orders</Button>}</>}>
      {error && <div className="form-error">{error}</div>}
      {orders === null ? <div className="muted">Loading orders…</div> : !orders.length
        ? <EmptyState icon={<Users size={24} />} title="Nothing new" message={`Commission is already given up to order #${driver.last_upto_order_id ?? '—'}.`} /> : (
        <>
          <p className="cell-sub" style={{ marginTop: 0 }}>Orders since the last commission. Click an order to give commission up to that order (the rest wait for the next time).</p>
          <DataGrid<Row> rows={orders} rowKey={(o) => o.order_id} onRowClick={(o) => setUpto(o.order_id)}
            columns={[
              { key: 'include', header: '', render: (o) => <input type="checkbox" checked={upto !== null && o.order_id <= upto} onChange={() => setUpto(o.order_id)} aria-label={`Up to ${o.order_no}`} /> },
              { key: 'order_no', header: 'Order', primary: true, render: (o) => <b style={{ opacity: upto !== null && o.order_id <= upto ? 1 : .5 }}>{o.order_no}</b> },
              { key: 'order_date', header: 'Date', render: (o) => date(o.order_date) },
              { key: 'status', header: 'Status', render: (o) => <Badge value={o.status} /> },
              { key: 'total_due', header: 'Amount', align: 'right', render: (o) => money(o.total_due) },
            ]} />
          <div className="form-help-box" style={{ margin: '14px 0', padding: '10px 14px', borderRadius: 10, background: 'var(--success-bg)', color: 'var(--success-text)' }}>
            Up to <b>{covered.at(-1)?.order_no ?? '—'}</b>: {covered.length} orders worth <b>{money(base)}</b>
          </div>
          <div className="form-grid">
            <div className="field"><label>Commission %</label>
              <input className="input" type="number" min="0" max="100" step="0.01" placeholder="optional" value={percent} onChange={(e) => setPercent(e.target.value)} /></div>
            <div className="field"><label>Commission amount<span className="req">*</span></label>
              <input className="input" type="number" min="0" step="0.01" value={amount} onChange={(e) => { setAmount(e.target.value); setPercent('') }} /></div>
            <div className="field"><label>Paid by</label>
              <select className="select" value={mode} onChange={(e) => setMode(e.target.value)}>{PAY_MODES.map((m) => <option key={m}>{m}</option>)}</select></div>
            <div className="field"><label>Reference</label>
              <input className="input" value={ref} disabled={mode === 'CASH'} onChange={(e) => setRef(e.target.value)} /></div>
            <div className="field full"><label>Notes</label><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          </div>
        </>
      )}
    </Modal>
  )
}

export function DriverCommissionsPage() {
  return <TabbedPage title="House driver commission" subtitle="Commission for orders of house-driver customers, kept up to the last order covered"
    tabs={[
      { key: 'drivers', label: 'House drivers', icon: <Users size={15} />, render: () => <HouseDrivers /> },
      { key: 'history', label: 'Commission given', icon: <Percent size={15} />, config: commissionsConfig },
    ]} />
}
