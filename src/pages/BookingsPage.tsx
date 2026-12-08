import { Ban, CheckCircle2, PackageCheck, UserCheck } from 'lucide-react'
import { useState } from 'react'
import { CrudPage } from '../components/crud/CrudPage'
import type { ResourceConfig } from '../components/crud/types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { DateInput } from '../components/ui/DateInput'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLookup } from '../hooks/useLookup'
import { http } from '../services/api'
import type { ApiError, Row } from '../types'
import { date, time, today } from '../utils/format'

/** Booking row actions. `only` limits them for the Assign drivers ('assign') and Pickup ('pickup') screens.
 *  Marking a booking as picked up is done only on the Pickup screen. */
export function BookingActions({ row, reload, endpoint = 'bookings', screen = '/bookings', only }:
  { row: Row; reload: () => void; endpoint?: string; screen?: string; only?: 'assign' | 'pickup' }) {
  const { rights, user } = useAuth()
  const toast = useToast()
  const [assigning, setAssigning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ assigned_driver_id: String(row.assigned_driver_id ?? ''), assigned_vehicle_id: String(row.assigned_vehicle_id ?? ''), assigned_date: row.booking_date, assigned_time: String(row.booking_time ?? '').slice(0, 5), note: '' })
  /** "Picked up" popup: when, who handed over the clothes, notes */
  const nowTime = () => new Date().toTimeString().slice(0, 5)
  const [picking, setPicking] = useState(false)
  const bookedOn = String(row.booking_date ?? '')
  /** default pickup date: today, but never before the booking date */
  const pickDate = () => (bookedOn && today() < bookedOn ? bookedOn : today())
  const [pick, setPick] = useState({ collected_on: pickDate(), collected_time: nowTime(), given_by: '', note: '' })
  const [pickErr, setPickErr] = useState<string | null>(null)
  const drivers = useLookup(assigning ? 'drivers' : undefined)
  const vehicles = useLookup(assigning ? 'vehicles' : undefined)
  if (!rights(screen).can_edit) return null

  const change = async (status: string, extra: Row = {}) => {
    setBusy(true)
    try {
      await http.post(`/${endpoint}/${row.booking_id}/status/`, { status, ...extra })
      toast.success('Booking updated', status.replace('_', ' '))
      setAssigning(false)
      setPicking(false)
      reload()
    } catch (e) {
      const err = e as ApiError
      const fields = Object.values(err.fieldErrors ?? {}).filter(Boolean).join(' ')
      if (status === 'PICKED_UP') setPickErr(fields || err.message)
      else toast.error('Could not update booking', fields || err.message)
    } finally { setBusy(false) }
  }
  const openPickup = () => { setPick({ collected_on: pickDate(), collected_time: nowTime(), given_by: '', note: '' }); setPickErr(null); setPicking(true) }
  const savePickup = () => {
    if (!pick.collected_on) return setPickErr('Enter the pickup date.')
    if (bookedOn && pick.collected_on < bookedOn) return setPickErr(`Pickup date cannot be before the booking date (${date(bookedOn)}).`)
    if (!pick.collected_time) return setPickErr('Enter the pickup time.')
    if (!pick.given_by.trim()) return setPickErr('Enter who handed over the clothes.')
    setPickErr(null)
    void change('PICKED_UP', { ...pick, given_by: pick.given_by.trim(), note: pick.note.trim() || undefined })
  }
  const s = row.status as string
  const isCustomer = user?.role_code === 'CUSTOMER'
  const isDriver = user?.role_code === 'DRIVER'
  return (
    <>
      {!only && !isCustomer && !isDriver && s === 'REQUESTED' && <Button size="sm" variant="secondary" icon={<CheckCircle2 size={14} />} loading={busy} onClick={() => change('CONFIRMED')}>Confirm</Button>}
      {only !== 'pickup' && !isCustomer && !isDriver && ['REQUESTED', 'CONFIRMED', 'ASSIGNED'].includes(s) && <Button size="sm" variant="secondary" icon={<UserCheck size={14} />} onClick={() => setAssigning(true)}>{s === 'ASSIGNED' ? 'Reassign' : 'Assign'}</Button>}
      {only === 'pickup' && !isCustomer && s === 'ASSIGNED' && <Button size="sm" variant="success" icon={<PackageCheck size={14} />} onClick={openPickup}>Picked up</Button>}
      {!only && !isDriver && ['REQUESTED', 'CONFIRMED', 'ASSIGNED'].includes(s) && <Button size="sm" variant="ghost" iconOnly icon={<Ban size={14} color="var(--danger)" />} title="Cancel booking" onClick={() => change('CANCELLED')} />}
      <Modal open={assigning} title={`Assign pickup #${row.booking_id}`} onClose={() => setAssigning(false)}
        footer={<><Button variant="secondary" onClick={() => setAssigning(false)}>Cancel</Button><Button loading={busy} disabled={!form.assigned_driver_id}
          onClick={() => change('ASSIGNED', { ...form, assigned_driver_id: Number(form.assigned_driver_id), assigned_vehicle_id: form.assigned_vehicle_id ? Number(form.assigned_vehicle_id) : null, note: form.note || undefined })}>Assign</Button></>}>
        <div className="form-grid">
          <div className="field"><label>Driver<span className="req">*</span></label><select className="select" value={form.assigned_driver_id} onChange={(e) => setForm({ ...form, assigned_driver_id: e.target.value })}><option value="">Select driver</option>{drivers.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
          <div className="field"><label>Vehicle</label><select className="select" value={form.assigned_vehicle_id} onChange={(e) => setForm({ ...form, assigned_vehicle_id: e.target.value })}><option value="">—</option>{vehicles.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
          <div className="field"><label>Date</label><DateInput value={form.assigned_date} onChange={(v) => setForm({ ...form, assigned_date: v })} /></div>
          <div className="field"><label>Time</label><input type="time" className="input" value={form.assigned_time} onChange={(e) => setForm({ ...form, assigned_time: e.target.value })} /></div>
          <div className="field full"><label>Note</label><input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Defaults to the driver name" /></div>
        </div>
      </Modal>
      <Modal open={picking} title={`Picked up · booking #${row.booking_id}`} onClose={() => setPicking(false)}
        footer={<><Button variant="secondary" onClick={() => setPicking(false)}>Cancel</Button>
          <Button variant="success" icon={<PackageCheck size={16} />} loading={busy} onClick={savePickup}>Save</Button></>}>
        <p className="cell-sub" style={{ marginTop: 0 }}>{String(row.customer_name ?? '')}{row.pickup_address ? ` · ${row.pickup_address}` : ''}</p>
        {pickErr && <div className="form-error">{pickErr}</div>}
        <div className="form-grid">
          <div className="field"><label>Date<span className="req">*</span></label><DateInput value={pick.collected_on} min={bookedOn || undefined} onChange={(v) => setPick({ ...pick, collected_on: v })} /></div>
          <div className="field"><label>Time<span className="req">*</span></label><input type="time" className="input" value={pick.collected_time} onChange={(e) => setPick({ ...pick, collected_time: e.target.value })} /></div>
          <div className="field full"><label>Given by<span className="req">*</span></label><input className="input" value={pick.given_by} maxLength={120} autoFocus
            placeholder="Person who handed over the clothes" onChange={(e) => setPick({ ...pick, given_by: e.target.value })} /></div>
          <div className="field full"><label>Notes</label><textarea className="textarea" value={pick.note} onChange={(e) => setPick({ ...pick, note: e.target.value })}
            placeholder="e.g. 3 bags, 1 bedsheet set" /></div>
        </div>
        <p className="cell-sub">The booking becomes Picked up only when you press Save.</p>
      </Modal>
    </>
  )
}

const STATUS_LABEL: Record<string, string> = { REQUESTED: 'Requested', CONFIRMED: 'Confirmed', ASSIGNED: 'Assigned', PICKED_UP: 'Picked up', CANCELLED: 'Cancelled' }
export const STATUSES = Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))

export const bookingsConfig: ResourceConfig = {
  title: 'Booking', singular: 'Booking', subtitle: 'Schedule, assign and collect pickups', endpoint: 'bookings',
  idKey: 'booking_id', screen: '/bookings', scope: 'branch', defaultOrdering: '-booking_id', canDelete: false,
  searchPlaceholder: 'Customer, mobile, address…', label: (r) => `#${r.booking_id} ${r.customer_name}`,
  // status as one-click chips: All · Requested · Confirmed · Assigned · Picked up · Cancelled
  chips: { name: 'status', options: STATUSES },
  // booking date From / To; both start at today (set when the screen opens, see BookingsPage)
  dateFilter: { column: 'booking_date', label: 'From' },
  filters: [{ name: 'assigned_driver_id', label: 'Drivers', lookup: 'drivers' }],
  columns: [
    { key: 'booking_id', header: 'Booking', primary: true, sortKey: 'booking_id', render: (r) => <div><div className="cell-title">#{r.booking_id} · {r.customer_name}</div></div> },
    { key: 'booking_date', header: 'Pickup date & time', sortKey: 'booking_date',
      render: (r) => <div><div>{date(r.booking_date)} · {time(r.booking_time)}</div>{r.collected_on && <div className="cell-sub">Picked up {date(r.collected_on)} {time(r.collected_time)}</div>}</div> },
    { key: 'customer_mobile', header: 'Mobile', render: (r) => <span className="mono">{r.customer_mobile}</span> },
    { key: 'pickup_address', header: 'Pickup at', render: (r) => [r.pickup_address, r.landmark].filter(Boolean).join(' · ') || '—' },
    { key: 'driver_name', header: 'Driver', render: (r) => r.driver_name ? `${r.driver_name}${r.vehicle_no ? ` · ${r.vehicle_no}` : ''}` : '—' },
    { key: 'inst_name', header: 'Branch', hideOnMobile: true },
    { key: 'status', header: 'Status', sortKey: 'status', render: (r) => <Badge value={r.status} label={STATUS_LABEL[r.status]} /> },
  ],
  fields: [
    { name: 'customer_id', label: 'Customer', type: 'customer', required: true, readOnlyOnEdit: true,
      fillFromCustomer: { building_no: 'building_no', street: 'street', zone: 'zone', landmark: 'landmark', inst_id: 'default_inst_id' } },
    { name: 'booking_date', label: 'Pickup date', type: 'date', required: true, defaultValue: today(), validate: (v) => !v || String(v) >= today() || 'Pickup date cannot be in the past' },
    { name: 'booking_time', label: 'Pickup time', type: 'time', required: true, defaultValue: '10:00' },
    { name: 'building_no', label: 'Building' },
    { name: 'street', label: 'Street' },
    { name: 'zone', label: 'Zone' },
    { name: 'landmark', label: 'Landmark' },
    { name: 'customer_notes', label: 'Notes', type: 'textarea' },
  ],
  detail: (r) => [['Booking', `#${r.booking_id}`], ['Customer', `${r.customer_name} · ${r.customer_mobile}`], ['When', `${date(r.booking_date)} ${time(r.booking_time)}`],
    ['Building', r.building_no], ['Street', r.street], ['Zone', r.zone], ['Landmark', r.landmark], ['Address', r.pickup_address], ['Notes', r.customer_notes], ['Status', <Badge value={r.status} />],
    ['Driver', r.driver_name], ['Vehicle', r.vehicle_no], ['Assigned', r.assigned_date ? `${date(r.assigned_date)} ${time(r.assigned_time)}` : '—'],
    ['Picked up', r.collected_on ? `${date(r.collected_on)} ${time(r.collected_time)}` : '—'], ['Given by', r.pickup_given_by ?? '—'], ['Pickup notes', r.pickup_notes ?? '—'], ['Branch', r.inst_name]],
  rowActions: (row, reload) => <BookingActions row={row} reload={reload} />,
}

export default function BookingsPage() {
  const { user } = useAuth()
  const base = { ...bookingsConfig, initialFilters: { booking_date_from: today(), booking_date_to: today() } }
  const config = user?.role_code === 'CUSTOMER'
    ? { ...base, fields: bookingsConfig.fields.filter((f) => f.name !== 'customer_id'),
        toPayload: (v: Row) => ({ ...v, customer_id: user.customer_id }) }
    : base
  return <CrudPage config={config} />
}
