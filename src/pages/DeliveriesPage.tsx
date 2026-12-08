import { PackageOpen, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { CrudPage } from '../components/crud/CrudPage'
import type { ResourceConfig } from '../components/crud/types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { DateInput } from '../components/ui/DateInput'
import { DataGrid } from '../components/ui/DataGrid'
import { EmptyState, PageHeader, Tabs } from '../components/ui/Misc'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { http } from '../services/api'
import type { ApiError, Order, Row } from '../types'
import { date, dateTime, today } from '../utils/format'
import { orderColumns } from './OrdersPage'

const DELIVERY_LABEL: Record<string, string> = { PENDING: 'Pending', OUT_FOR_DELIVERY: 'Out for delivery', DELIVERED: 'Delivered', FAILED: 'Failed' }
const DELIVERY_STATUSES = Object.entries(DELIVERY_LABEL).map(([value, label]) => ({ value, label }))
const nowTime = () => new Date().toTimeString().slice(0, 5)

/** Update popup: Delivered needs who received it and the date and time; the status changes only on Save. */
function DeliveryStatusAction({ row, reload }: { row: Row; reload: () => void }) {
  const toast = useToast()
  const { rights } = useAuth()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ status: 'DELIVERED', received: '', on: today(), at: nowTime(), note: '' })
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (row.delivery_status === 'DELIVERED' || !rights('/deliveries').can_edit) return null
  const delivered = form.status === 'DELIVERED'
  const openPopup = () => { setForm({ status: 'DELIVERED', received: String(row.received_by_name ?? ''), on: today(), at: nowTime(), note: '' }); setErr(null); setOpen(true) }
  const save = async () => {
    if (delivered) {
      if (!form.received.trim()) return setErr('Enter who received the order.')
      if (!form.on) return setErr('Enter the delivered date.')
      if (!form.at) return setErr('Enter the delivered time.')
    }
    setErr(null); setBusy(true)
    try {
      await http.post(`/deliveries/${row.delivery_id}/status/`, {
        delivery_status: form.status, received_by_name: form.received.trim() || undefined, note: form.note.trim() || undefined,
        // local date + time with this computer's time-zone offset, so it is saved exactly as entered
        delivered_at: delivered ? new Date(`${form.on}T${form.at}:00`).toISOString() : undefined,
      })
      toast.success('Delivery updated', DELIVERY_LABEL[form.status]); setOpen(false); reload()
    } catch (e) {
      const ex = e as ApiError
      setErr(Object.values(ex.fieldErrors ?? {}).filter(Boolean).join(' ') || ex.message)
    } finally { setBusy(false) }
  }
  return (
    <>
      <Button size="sm" variant="secondary" onClick={openPopup}>Update</Button>
      <Modal open={open} title={`Delivery #${row.delivery_id} · ${row.order_no}`} onClose={() => setOpen(false)}
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
        <p className="cell-sub" style={{ marginTop: 0 }}>{String(row.customer_name ?? '')}</p>
        {err && <div className="form-error">{err}</div>}
        <div className="form-grid">
          <div className="field"><label>Status</label><select className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {DELIVERY_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></div>
          <div className="field"><label>Received by{delivered && <span className="req">*</span>}</label>
            <input className="input" value={form.received} maxLength={120} placeholder="Person who received the order" onChange={(e) => setForm({ ...form, received: e.target.value })} /></div>
          {delivered && <>
            <div className="field"><label>Delivered date<span className="req">*</span></label><DateInput value={form.on} onChange={(v) => setForm({ ...form, on: v })} /></div>
            <div className="field"><label>Delivered time<span className="req">*</span></label><input type="time" className="input" value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} /></div>
          </>}
          <div className="field full"><label>Notes</label><textarea className="textarea" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
        </div>
        {delivered && <p className="cell-sub">The delivery becomes Delivered only when you press Save.</p>}
      </Modal>
    </>
  )
}

const deliveriesConfig: ResourceConfig = {
  title: 'Deliveries', singular: 'Delivery', endpoint: 'deliveries', idKey: 'delivery_id', screen: '/deliveries',
  canCreate: false, canEdit: false, canDelete: false, label: (r) => `#${r.delivery_id}`, defaultOrdering: '-delivery_id',
  chips: { name: 'delivery_status', options: DELIVERY_STATUSES },
  filters: [{ name: 'driver_id', label: 'Drivers', lookup: 'drivers' }],
  // date the delivery was created; From / To start at the current month (see DeliveriesPage)
  dateFilter: { column: 'created_at', label: 'From' },
  columns: [
    { key: 'order_no', header: 'Order', primary: true, render: (r) => <div><div className="cell-title">{r.order_no}</div><div className="cell-sub">{r.customer_name}</div></div> },
    { key: 'driver_name', header: 'Driver', render: (r) => r.driver_name ?? 'Counter' },
    { key: 'vehicle_no', header: 'Vehicle', hideOnMobile: true },
    { key: 'received_by_name', header: 'Received by', render: (r) => r.received_by_name || '—' },
    { key: 'assigned_date', header: 'Assigned', sortKey: 'assigned_date',
      render: (r) => (r.assigned_date ? <div><div>{date(r.assigned_date)}</div><div className="cell-sub">{String(r.assigned_time ?? '').slice(0, 5)}</div></div> : '—') },
    { key: 'delivered_at', header: 'Delivered', sortKey: 'delivered_at',
      render: (r) => (r.delivered_at ? <div><div>{date(r.delivered_at)}</div><div className="cell-sub">{dateTime(r.delivered_at).slice(11)}</div></div> : '—') },
    { key: 'delivery_status', header: 'Status', render: (r) => <Badge value={r.delivery_status} label={DELIVERY_LABEL[r.delivery_status]} /> },
  ],
  fields: [],
  rowActions: (row, reload) => <DeliveryStatusAction row={row} reload={reload} />,
}

function ReadyList() {
  const navigate = useNavigate()
  const [rows, setRows] = useState<Order[] | null>(null)
  useEffect(() => { http.get<Order[]>('/deliveries/ready/').then(setRows).catch(() => setRows([])) }, [])
  return (
    <div className="card">
      <div className="card-head"><h3>Ready for delivery</h3><span className="cell-sub">Ready or paid orders – open one to deliver</span></div>
      <DataGrid columns={orderColumns} rows={rows ?? []} loading={rows === null} rowKey={(o) => o.order_id} onRowClick={(o) => navigate(`/orders/${o.order_id}`)}
        empty={<EmptyState icon={<PackageOpen size={24} />} title="All caught up" message="No orders are waiting for delivery." />} />
    </div>
  )
}

/** created_at From / To = first and last day of the current month */
function monthFilter() {
  const d = new Date()
  const iso = (x: Date) => x.toLocaleDateString('en-CA')
  return { created_at_from: iso(new Date(d.getFullYear(), d.getMonth(), 1)), created_at_to: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)) }
}

export default function DeliveriesPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'ready'
  // drivers and vehicles moved to their own screens under Delivery
  if (tab === 'drivers') return <Navigate to="/drivers" replace />
  if (tab === 'vehicles') return <Navigate to="/vehicles" replace />
  return (
    <div className="fade-in">
      <PageHeader title="Deliveries" subtitle="Hand over finished orders" />
      <Tabs active={tab} onChange={(t) => setParams({ tab: t })} tabs={[
        { key: 'ready', label: 'Ready', icon: <PackageOpen size={15} /> }, { key: 'deliveries', label: 'Deliveries', icon: <Truck size={15} /> }]} />
      {tab === 'ready' && <ReadyList />}
      {tab === 'deliveries' && <CrudPage config={{ ...deliveriesConfig, initialFilters: monthFilter() }} embedded />}
    </div>
  )
}
