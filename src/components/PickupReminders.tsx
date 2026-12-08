/* Pickup reminders: bookings whose pickup time is near (or past) and that are not picked up yet. */
import { BellRing, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { http } from '../services/api'
import { date, time } from '../utils/format'
import { Badge } from './ui/Badge'

interface Reminder { booking_id: number; customer_name: string; customer_mobile?: string; booking_date: string; booking_time: string; status: string; pickup_address: string | null; landmark: string | null; driver_name: string | null; minutes: number; overdue: boolean }
const POLL_MS = 60_000
const LEAD_MIN = 30
const SEEN = 'web.pickup-reminders'

const span = (m: number) => (m >= 2880 ? `${Math.floor(m / 1440)} days` : m >= 120 ? `${Math.round(m / 60)} h` : `${m} min`)
const when = (r: Reminder) => (r.overdue ? `${span(Math.abs(r.minutes))} late` : r.minutes <= 0 ? 'now' : `in ${r.minutes} min`)

/** Polls every minute: a bar under the top bar, a toast and a desktop notification (when allowed) once per booking
 *  when it becomes due (30 minutes before the pickup time) and again when it is late. */
export function PickupReminders() {
  const { rights } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const endpoint = rights('/bookings').can_view ? '/bookings/reminders/' : rights('/pickups').can_view ? '/pickups/reminders/' : null
  const [items, setItems] = useState<Reminder[]>([])
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState('')
  const toastRef = useRef(toast); toastRef.current = toast

  useEffect(() => {
    if (!endpoint) return
    let stop = false
    const tick = () => http.get<{ reminders: Reminder[] }>(endpoint, { params: { lead: LEAD_MIN } }).then(({ reminders }) => {
      if (stop) return
      setItems(reminders)
      const seen = new Set<string>(JSON.parse(sessionStorage.getItem(SEEN) ?? '[]'))
      const fresh = reminders.filter((r) => !seen.has(`${r.booking_id}:${r.overdue ? 'late' : 'due'}`))
      if (!fresh.length) return
      fresh.forEach((r) => seen.add(`${r.booking_id}:${r.overdue ? 'late' : 'due'}`))
      sessionStorage.setItem(SEEN, JSON.stringify([...seen].slice(-500)))
      const text = fresh.length === 1 ? `Booking #${fresh[0].booking_id} ${fresh[0].customer_name} – ${when(fresh[0])}` : `${fresh.length} pickups due or late`
      toastRef.current.notify(fresh.some((r) => r.overdue) ? 'warning' : 'info', 'Pickup reminder', text)
      setHidden('')
      if ('Notification' in window && Notification.permission === 'granted') {
        try { new Notification('Pickup reminder', { body: fresh.map((r) => `#${r.booking_id} ${r.customer_name} ${time(r.booking_time)} – ${when(r)}`).join('\n'), tag: 'pickup-reminder' }) } catch { /* not allowed here */ }
      }
    }).catch(() => { /* try again next time */ })
    void tick()
    const t = setInterval(tick, POLL_MS)
    return () => { stop = true; clearInterval(t) }
  }, [endpoint])

  const key = items.map((r) => `${r.booking_id}${r.overdue}`).join(',')
  if (!endpoint || !items.length || hidden === key) return null
  const late = items.filter((r) => r.overdue).length
  const canNotify = 'Notification' in window && Notification.permission === 'default'
  const go = (r: Reminder) => {
    setOpen(false)
    if (r.status === 'ASSIGNED' && rights('/pickups').can_view) navigate('/pickups')
    else if (r.status !== 'ASSIGNED' && rights('/assign-drivers').can_view) navigate('/assign-drivers')
    else navigate('/bookings')
  }
  return (
    <div className={`reminder-bar ${late ? 'late' : ''}`} role="status">
      <button type="button" className="reminder-main" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <BellRing size={17} />
        <span><b>{items.length} pickup{items.length === 1 ? '' : 's'}</b> {late ? `· ${late} late` : 'due soon'} – not picked up yet</span>
      </button>
      {canNotify && <button type="button" className="btn btn-secondary btn-sm" onClick={() => void Notification.requestPermission()}>Enable alerts</button>}
      <button type="button" className="btn btn-ghost btn-icon" onClick={() => setHidden(key)} aria-label="Hide until something changes" title="Hide until something changes"><X size={16} /></button>
      {open && (
        <div className="reminder-list">
          {items.map((r) => (
            <button type="button" key={r.booking_id} className="reminder-item" onClick={() => go(r)}>
              <b>#{r.booking_id}</b>
              <span className="reminder-who">{r.customer_name}{r.pickup_address ? ` · ${r.pickup_address}` : ''}{r.landmark ? ` · ${r.landmark}` : ''}{r.driver_name ? ` · ${r.driver_name}` : ''}</span>
              <span className="muted">{date(r.booking_date)} {time(r.booking_time)}</span>
              <Badge value={r.status} />
              <b className={r.overdue ? 'reminder-late' : ''}>{when(r)}</b>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
