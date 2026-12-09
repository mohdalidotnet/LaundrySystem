import { CalendarClock, ClipboardList, Coins, PackageCheck, Plus, TrendingUp, Users, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { EmptyState, Loader, StatCard } from '../components/ui/Misc'
import { useAuth } from '../contexts/AuthContext'
import { dashboardApi } from '../services/domain.service'
import type { ApiError, DashboardData } from '../types'
import { date, dayMonth, money, num, time } from '../utils/format'
import { ORDER_FLOW, ORDER_STATUS_LABEL, STATUS_COLORS } from '../utils/status'

const PIE = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#8b5cf6']

export default function DashboardPage() {
  const { user, rights } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    dashboardApi.get().then(setData).catch((e: ApiError) => setError(e.message))
  }, [])

  if (error) return <div className="card"><EmptyState title="Dashboard unavailable" message={error} /></div>
  if (!data) return <Loader />
  const k = data.kpis
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const pipeline = ORDER_FLOW.slice(0, 5).map((s) => ({ status: s, n: data.status_counts[s] ?? 0 }))
  const pipeMax = Math.max(1, ...pipeline.map((p) => p.n))
  const trend = data.trend.map((t) => ({ ...t, label: dayMonth(t.date), billed: Number(t.billed), collected: Number(t.collected) }))

  return (
    <div className="fade-in">
      <div className="hero">
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <h2>{greet}, {user?.user_full_name.split(' ')[0]} 👋</h2>
            <p>{user?.tenant_name ?? 'All tenants'} · {date(data.today)} · {k.open_orders} open orders, {k.ready_to_deliver} ready to go out.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {rights('/orders').can_add && <Button variant="secondary" icon={<Plus size={16} />} onClick={() => navigate('/orders/new')}>New order</Button>}
            {rights('/bookings').can_add && <Button variant="secondary" icon={<CalendarClock size={16} />} onClick={() => navigate('/bookings')}>Book pickup</Button>}
          </div>
        </div>
      </div>

      <div className="grid grid-4 kpis" style={{ marginBottom: 16 }}>
        <StatCard label="Orders today" value={num(k.orders_today)} sub={`Billed ${money(k.billed_today)}`} icon={<ClipboardList size={20} />} tone="tone-brand" />
        <StatCard label="Collected today" value={money(k.collected_today)} sub="Cash, card, Farwan…" icon={<Wallet size={20} />} tone="tone-green" />
        <StatCard label="Outstanding" value={money(k.outstanding_balance)} sub="Unpaid balances" icon={<Coins size={20} />} tone="tone-amber" />
        {k.active_customers !== null
          ? <StatCard label="Customers" value={num(k.active_customers)} sub={`${k.pending_pickups} pickups pending`} icon={<Users size={20} />} tone="tone-violet" />
          : <StatCard label="Pickups pending" value={num(k.pending_pickups)} icon={<CalendarClock size={20} />} tone="tone-violet" />}
      </div>

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <div className="card span-2">
          <div className="card-head"><h3><TrendingUp size={16} style={{ verticalAlign: -3, marginRight: 6 }} />Billing vs collections · 14 days</h3></div>
          <div style={{ height: 280, padding: '12px 8px 4px' }}>
            <ResponsiveContainer>
              <AreaChart data={trend} margin={{ left: 0, right: 12, top: 8 }}>
                <defs>
                  <linearGradient id="gBilled" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6366f1" stopOpacity={0.35} /><stop offset="1" stopColor="#6366f1" stopOpacity={0} /></linearGradient>
                  <linearGradient id="gCollected" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#06b6d4" stopOpacity={0.35} /><stop offset="1" stopColor="#06b6d4" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-3)' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-3)' }} tickLine={false} axisLine={false} width={48} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-elev)' }} formatter={(v) => money(Number(v))} />
                <Area type="monotone" dataKey="billed" name="Billed" stroke="#6366f1" strokeWidth={2.5} fill="url(#gBilled)" />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#06b6d4" strokeWidth={2.5} fill="url(#gCollected)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h3>Production pipeline</h3><Link to="/orders" className="cell-sub">Board →</Link></div>
          <div className="card-pad" style={{ display: 'grid', gap: 14 }}>
            {pipeline.map((p) => (
              <div key={p.status}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontWeight: 600 }}><span className="legend-dot" style={{ background: STATUS_COLORS[p.status] }} />{ORDER_STATUS_LABEL[p.status]}</span>
                  <b className="mono">{p.n}</b>
                </div>
                <div style={{ height: 8, background: 'var(--bg-hover)', borderRadius: 99 }}>
                  <div style={{ width: `${(p.n / pipeMax) * 100}%`, height: '100%', borderRadius: 99, background: STATUS_COLORS[p.status], transition: 'width .6s' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-3">
        <div className="card span-2">
          <div className="card-head"><h3>Recent orders</h3><Link to="/orders" className="cell-sub">View all →</Link></div>
          {data.recent_orders.length ? data.recent_orders.map((o) => (
            <div key={o.order_id} className="list-row" style={{ cursor: 'pointer' }} onClick={() => navigate(`/orders/${o.order_id}`)}>
              <div style={{ minWidth: 0 }}>
                <div className="cell-title">{o.order_no} · {o.customer_name}</div>
                <div className="cell-sub">{date(o.order_date)} · <Badge value={o.payment_status} plain /></div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontWeight: 700 }}>{money(o.total_due)}</div>
                <Badge value={o.status} label={ORDER_STATUS_LABEL[o.status]} />
              </div>
            </div>
          )) : <EmptyState icon={<PackageCheck size={24} />} title="No orders yet" />}
        </div>
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          {!!data.collections_today?.length && (
            <div className="card">
              <div className="card-head"><h3>Collections by mode today</h3></div>
              {data.collections_today.map((p) => (
                <div key={p.tran_type} className="list-row">
                  <span>{p.tran_type === 'DISCOUNT' ? 'Discount' : p.tran_type.charAt(0) + p.tran_type.slice(1).toLowerCase()} <span className="cell-sub">· {p.n}</span></span>
                  <b className="mono">{money(p.amount)}</b>
                </div>
              ))}
            </div>
          )}
          <div className="card">
            <div className="card-head"><h3>Payment mix · 14 days</h3></div>
            {data.payment_mix.length ? (
              <div style={{ height: 180 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={data.payment_mix.map((p) => ({ ...p, amount: Number(p.amount) }))} dataKey="amount" nameKey="tran_type" innerRadius={48} outerRadius={72} paddingAngle={3}>
                      {data.payment_mix.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => money(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : <div className="card-pad muted">No collections in this period.</div>}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', padding: '0 20px 16px' }}>
              {data.payment_mix.map((p, i) => <span key={p.tran_type} className="cell-sub"><span className="legend-dot" style={{ background: PIE[i % PIE.length] }} />{p.tran_type} · {money(p.amount)}</span>)}
            </div>
          </div>
          <div className="card">
            <div className="card-head"><h3>Upcoming pickups</h3><Link to="/bookings" className="cell-sub">All →</Link></div>
            {data.upcoming_pickups.length ? data.upcoming_pickups.map((b) => (
              <div key={b.booking_id} className="list-row">
                <div><div className="cell-title">{b.customer__customer_name}</div><div className="cell-sub">{date(b.booking_date)} · {time(b.booking_time)}</div></div>
                <Badge value={b.status} />
              </div>
            )) : <div className="card-pad muted">No pending pickups.</div>}
          </div>
        </div>
      </div>
    </div>
  )
}
