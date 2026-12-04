import { CrudPage } from '../components/crud/CrudPage'
import type { ResourceConfig } from '../components/crud/types'
import { driversConfig, vehiclesConfig } from '../config/resources'
import { date, time } from '../utils/format'
import { BookingActions, bookingsConfig, STATUSES } from './BookingsPage'

/** Delivery › Vehicles */
export function VehiclesPage() {
  return <CrudPage config={{ ...vehiclesConfig, subtitle: 'Vehicles used for pickups and deliveries' }} />
}

/** Delivery › Drivers */
export function DriversPage() {
  return <CrudPage config={{ ...driversConfig, subtitle: 'Drivers who collect and deliver orders' }} />
}

/** Delivery › Assign drivers: open pickup bookings, assign or reassign a driver and vehicle. */
const assignConfig: ResourceConfig = {
  ...bookingsConfig,
  title: 'Assign drivers', singular: 'Booking', subtitle: 'Give each pickup a driver and vehicle',
  endpoint: 'assign-drivers', screen: '/assign-drivers', dateFilter: undefined,
  canCreate: false, canEdit: false, canDelete: false, defaultOrdering: 'booking_date',
  // the list shows open bookings (requested, confirmed, assigned) unless a status is picked
  chips: { name: 'status', allLabel: 'All open', options: STATUSES.filter((s) => ['REQUESTED', 'CONFIRMED', 'ASSIGNED'].includes(s.value)) },
  filters: [{ name: 'assigned_driver_id', label: 'Drivers', lookup: 'drivers' }],
  rowActions: (row, reload) => <BookingActions row={row} reload={reload} endpoint="assign-drivers" screen="/assign-drivers" only="assign" />,
}
export function AssignDriversPage() {
  return <CrudPage config={assignConfig} />
}

/** PICKUP & DELIVERY › Pickup: assigned bookings to collect (mark them picked up) and the ones already picked up,
 *  with who handed them over and when. Drivers see their own. */
const pickupConfig: ResourceConfig = {
  ...bookingsConfig,
  title: 'Pickup', singular: 'Pickup', subtitle: 'Pickups to collect and pickups done',
  endpoint: 'pickups', screen: '/pickups',
  dateFilter: { column: 'booking_date', label: 'From' },
  canCreate: false, canEdit: false, canDelete: false, defaultOrdering: '-booking_date',
  chips: { name: 'status', options: STATUSES.filter((s) => ['ASSIGNED', 'PICKED_UP'].includes(s.value)) },
  filters: [{ name: 'assigned_driver_id', label: 'Drivers', lookup: 'drivers' }],
  columns: [
    ...bookingsConfig.columns.filter((c) => c.key !== 'inst_name'),
    { key: 'collected_on', header: 'Picked up', sortKey: 'collected_on',
      render: (r) => (r.collected_on ? <div><div>{date(r.collected_on)}</div><div className="cell-sub">{time(r.collected_time)}</div></div> : '—') },
    { key: 'pickup_given_by', header: 'Given by', render: (r) => r.pickup_given_by ?? '—' },
  ],
  rowActions: (row, reload) => <BookingActions row={row} reload={reload} endpoint="pickups" screen="/pickups" only="pickup" />,
}
/** first and last day of the current month (yyyy-mm-dd) */
function currentMonth(): [string, string] {
  const d = new Date()
  const iso = (x: Date) => x.toLocaleDateString('en-CA')
  return [iso(new Date(d.getFullYear(), d.getMonth(), 1)), iso(new Date(d.getFullYear(), d.getMonth() + 1, 0))]
}
export function PickupsPage() {
  const [from, to] = currentMonth()
  return <CrudPage config={{ ...pickupConfig, initialFilters: { booking_date_from: from, booking_date_to: to } }} />
}
