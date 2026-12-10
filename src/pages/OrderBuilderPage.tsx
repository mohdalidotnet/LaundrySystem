import { ArrowLeft, Plus, Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CustomerPicker } from '../components/CustomerPicker'
import { Button } from '../components/ui/Button'
import { DateInput } from '../components/ui/DateInput'
import { EmptyState, Loader, PageHeader } from '../components/ui/Misc'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLookup } from '../hooks/useLookup'
import { http } from '../services/api'
import { resource } from '../services/crud.service'
import { ordersApi, pricesApi } from '../services/domain.service'
import { guessIcon, isPicture, ItemIcon } from '../components/ItemIcon'
import type { ApiError, Option, Order, Row } from '../types'
import { date, money, today, uuid } from '../utils/format'

interface MatrixItem { item_id: number; item_code: string; item_name: string; local_name: string | null; tax_percent: number; icon?: string | null; show_order?: number; dynamic_price?: boolean; dynamic_sized?: boolean }
interface MatrixService { service_type_id: number; service_type_name: string; service_local_name: string | null; extra_percent: number; reduction_percent: number }
interface Matrix { items: MatrixItem[]; services: MatrixService[]; rates: Record<string, { rate: number; active: boolean }> }
/** One row of the item grid; item/service stay empty until chosen. */
interface Line { key: string; item_id?: number; service_type_id?: number; nos: string; rate?: string }
interface FilledLine { key: string; item_id: number; service_type_id: number; nos: number; rate?: string }

const r2 = (n: number) => Math.round(n * 100) / 100
const blankLine = (): Line => ({ key: uuid(), nos: '1' })
const withLocal = (name: string, local?: string | null) => (local ? `${name} · ${local}` : name)
const FIRST_ROWS = 5
/** decimal entry: digits and one dot ("1.", "0.5" stay as typed) */
const decimal = (v: string) => { const t = v.replace(/[^0-9.]/g, ''); const i = t.indexOf('.'); return i < 0 ? t : t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, '') }
/** quantity: decimals only for items marked Dynamic sized, whole numbers for the others */
const qty = (v: string, sized?: boolean) => (sized ? decimal(v) : v.replace(/[^0-9]/g, ''))
const wholeQty = (nos: string) => { const n = Math.floor(Number(nos) || 0); return String(n > 0 ? n : 1) }

/** Same formula as the backend (and the existing custom_orders_details rows). */
function priceLine(line: FilledLine, m: Matrix) {
  const item = m.items.find((i) => i.item_id === line.item_id)
  const svc = m.services.find((s) => s.service_type_id === line.service_type_id)
  // dynamic price items: the rate typed on the row; others: the price list rate
  const rate = item?.dynamic_price && line.rate !== undefined ? Number(line.rate) || 0 : Number(m.rates[`${line.item_id}-${line.service_type_id}`]?.rate ?? 0)
  const base = r2(line.nos * rate)
  const adj = r2((base * (Number(svc?.extra_percent ?? 0) - Number(svc?.reduction_percent ?? 0))) / 100)
  const tax = r2(((base + adj) * Number(item?.tax_percent ?? 0)) / 100)
  return { rate, base, adj, tax, cost: r2(base + adj + tax), item, svc }
}

export default function OrderBuilderPage() {
  const { id } = useParams()
  const editing = !!id
  const navigate = useNavigate()
  const toast = useToast()
  const { user, isSuper, isTenantWide } = useAuth()
  const [order, setOrder] = useState<Order | null>(null)
  const [customer, setCustomer] = useState<Option | null>(null)
  const [tenantId, setTenantId] = useState<number | undefined>(user?.tenant_id ?? undefined)
  const [instId, setInstId] = useState<string>('')
  const [matrix, setMatrix] = useState<Matrix | null>(null)
  /** the one service type of this order: every line is priced with it */
  const [serviceId, setServiceId] = useState<number | null>(null)
  const [lines, setLines] = useState<Line[]>(() => Array.from({ length: FIRST_ROWS }, blankLine))
  const [mode, setMode] = useState('WALK_IN')
  const [bookingId, setBookingId] = useState('')
  const [deliveryOn, setDeliveryOn] = useState(today)
  const [advance, setAdvance] = useState('0')
  const [discount, setDiscount] = useState('')
  const [tranType, setTranType] = useState('CASH')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [bookings, setBookings] = useState<Row[]>([])
  const [prev, setPrev] = useState<{ count: number; total: number } | null>(null)
  const [q, setQ] = useState('')
  const idem = useMemo(() => uuid(), [])
  const branches = useLookup(isTenantWide ? 'branches' : undefined, { tenant_id: isSuper ? tenantId : undefined })
  const tenants = useLookup(isSuper ? 'tenants' : undefined)

  useEffect(() => {
    if (!editing) return
    ordersApi.get(id!).then((o) => {
      setOrder(o)
      setTenantId(o.tenant_id)
      setCustomer({ value: o.customer_id, label: `${o.customer_name} · ${o.customer_mobile}` })
      setDeliveryOn(o.delivery_on ?? '')
      const details = o.details ?? []
      // older orders may mix service types: the first one becomes the order's service type
      const sid = details[0]?.service_type_id ?? null
      setServiceId(sid)
      const rows: Line[] = details.map((d) => ({ key: uuid(), item_id: d.item_id, service_type_id: sid ?? d.service_type_id, nos: String(Number(d.nos)), rate: String(Number(d.unit_price)) }))
      setLines([...rows, ...Array.from({ length: Math.max(1, FIRST_ROWS - rows.length) }, blankLine)])
    }).catch((e: ApiError) => setError(e.message))
  }, [editing, id])

  const [params] = useSearchParams()
  const preselect = params.get('customer')
  useEffect(() => {
    if (editing || !preselect) return
    http.get<Row>(`/customers/${preselect}/`).then((c) => setCustomer({ value: c.customer_id, label: `${c.customer_name} · ${c.mobile ?? ''}`, tenant_id: c.tenant_id, inst_id: c.inst_id }))
      .catch(() => undefined)
  }, [editing, preselect])

  useEffect(() => {
    if (!tenantId) { setMatrix(null); return }
    pricesApi.matrix(isSuper ? { tenant_id: tenantId } : undefined).then((m) => setMatrix(m as Matrix)).catch((e: ApiError) => setError(e.message))
  }, [tenantId, isSuper])

  useEffect(() => {
    if (customer?.tenant_id && isSuper) setTenantId(customer.tenant_id)
    if (!customer || editing) { setBookings([]); return }
    resource('bookings').all({ customer_id: customer.value, status: 'PICKED_UP' }).then(setBookings).catch(() => setBookings([]))
  }, [customer, isSuper, editing])

  // previous balance: what the customer still owes on earlier orders, shown as soon as the customer is chosen
  useEffect(() => {
    setPrev(null)
    if (!customer || editing) return
    let live = true
    http.get<{ count: number; total: number }>('/orders/previous-balance/', { params: { customer_id: customer.value } })
      .then((r) => { if (live) setPrev({ count: r.count, total: Number(r.total) }) }).catch(() => {})
    return () => { live = false }
  }, [customer, editing])

  /** services that have at least one priced item */
  const services = useMemo(() => (matrix?.services ?? []).filter((s) => matrix!.items.some((i) => matrix!.rates[`${i.item_id}-${s.service_type_id}`]?.active)), [matrix])
  /** item choices for the selected service type: value "item-service" */
  const choices = useMemo(() => {
    if (!matrix || !serviceId) return []
    return matrix.items
      .filter((i) => matrix.rates[`${i.item_id}-${serviceId}`]?.active)
      .map((i) => ({ value: `${i.item_id}-${serviceId}`, label: `${isPicture(i.icon) ? '' : `${i.icon || guessIcon(i.item_name)} `}${withLocal(i.item_name, i.local_name)} — ${money(matrix.rates[`${i.item_id}-${serviceId}`].rate, false)}` }))
  }, [matrix, serviceId])

  const filled: FilledLine[] = lines.filter((l) => l.item_id && l.service_type_id)
    .map((l) => ({ key: l.key, item_id: l.item_id!, service_type_id: l.service_type_id!, nos: Number(l.nos), rate: l.rate }))
  const priced = useMemo(() => new Map(matrix ? filled.map((l) => [l.key, priceLine(l, matrix)]) : []), [filled, matrix])
  const totals = [...priced.values()].reduce((t, p) => ({ base: t.base + p.base, adj: t.adj + p.adj, tax: t.tax + p.tax, cost: t.cost + p.cost }), { base: 0, adj: 0, tax: 0, cost: 0 })

  /** One service type per order: switching keeps the chosen items and re-prices them at the new service's rates. */
  const selectService = (sid: number) => {
    setServiceId(sid)
    setLines((ls) => ls.map((l) => (l.item_id ? { ...l, service_type_id: sid } : l)))
  }
  const updateLine = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const chooseItem = (key: string, value: string) => {
    if (!value) return updateLine(key, { item_id: undefined, service_type_id: undefined })
    const [item_id, service_type_id] = value.split('-').map(Number)
    const sized = matrix?.items.find((i) => i.item_id === item_id)?.dynamic_sized
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, item_id, service_type_id, rate: startRate(item_id, service_type_id),
      nos: sized || l.nos === '' ? l.nos : wholeQty(l.nos) } : l)))
  }
  /** dynamic price: the row starts at the price list rate (empty when it is 0, so the counter types it) */
  const startRate = (item_id: number, sid: number) => {
    if (!matrix?.items.find((i) => i.item_id === item_id)?.dynamic_price) return undefined
    const r = Number(matrix.rates[`${item_id}-${sid}`]?.rate ?? 0)
    return r > 0 ? String(r) : ''
  }
  /** Price list box: a click adds the item (1 more if it is already on a row, else the first empty row or a new one). */
  const addItem = (item_id: number) => {
    if (!serviceId) return
    setLines((ls) => {
      const found = ls.find((l) => l.item_id === item_id)
      if (found) return ls.map((l) => (l === found ? { ...l, nos: String(r2((Number(l.nos) || 0) + 1)) } : l))
      const blank = ls.find((l) => !l.item_id)
      const rate = startRate(item_id, serviceId)
      if (blank) return ls.map((l) => (l === blank ? { ...l, item_id, service_type_id: serviceId, nos: '1', rate } : l))
      return [...ls, { key: uuid(), item_id, service_type_id: serviceId, nos: '1', rate }]
    })
  }
  const listItems = useMemo(() => {
    if (!matrix || !serviceId) return []
    const needle = q.trim().toLowerCase()
    return matrix.items.filter((i) => matrix.rates[`${i.item_id}-${serviceId}`]?.active)
      .filter((i) => !needle || [i.item_name, i.local_name, i.item_code].some((x) => x?.toLowerCase().includes(needle)))
  }, [matrix, serviceId, q])
  const removeLine = (key: string) => setLines((ls) => (ls.length > 1 ? ls.filter((l) => l.key !== key) : [blankLine()]))

  const submit = async () => {
    setError(null)
    if (!customer) return setError('Select a customer.')
    if (!serviceId) return setError('Select the service type.')
    if (!filled.length) return setError('Add at least one item.')
    if (filled.some((l) => !(l.nos > 0))) return setError('Quantity must be greater than zero on every row.')
    const notWhole = filled.filter((l) => !Number.isInteger(l.nos) && !matrix?.items.find((i) => i.item_id === l.item_id)?.dynamic_sized)
    if (notWhole.length) return setError(`Quantity of ${notWhole.map((l) => matrix?.items.find((i) => i.item_id === l.item_id)?.item_name).join(', ')} must be a whole number.`)
    if (filled.some((l) => !matrix?.rates[`${l.item_id}-${l.service_type_id}`]?.active)) return setError('Some items have no price for this service type. Change or remove them.')
    const noRate = filled.filter((l) => matrix?.items.find((i) => i.item_id === l.item_id)?.dynamic_price && !(Number(l.rate) > 0))
    if (noRate.length) return setError(`Enter the rate for ${noRate.map((l) => matrix?.items.find((i) => i.item_id === l.item_id)?.item_name).join(', ')} (dynamic price).`)
    if (isTenantWide && !editing && !instId) return setError('Select the branch for this order.')
    const items = filled.map((l) => ({ item_id: l.item_id, service_type_id: l.service_type_id, nos: l.nos,
      ...(matrix?.items.find((i) => i.item_id === l.item_id)?.dynamic_price ? { rate: Number(l.rate) || 0 } : {}) }))
    const adv = Number(advance || 0)
    const disc = editing ? 0 : Number(discount || 0)
    if (adv < 0) return setError('Advance cannot be negative.')
    if (disc < 0) return setError('Discount cannot be negative.')
    if (adv + disc > r2(totals.cost)) return setError('Advance + discount cannot exceed the order total.')
    setSaving(true)
    try {
      const saved = editing
        ? await ordersApi.updateItems(Number(id), items, deliveryOn || null)
        : await http.post<Order>('/orders/', {
          customer_id: customer.value, tenant_id: isSuper ? tenantId : undefined, inst_id: instId ? Number(instId) : undefined,
          booking_id: bookingId ? Number(bookingId) : null, service_mode: mode, delivery_on: deliveryOn || null,
          idempotency_key: idem, items, payment: adv > 0 || disc > 0 ? { amount: adv, discount: disc, tran_type: tranType } : null,
        })
      toast.success(editing ? 'Order updated' : 'Order created', `${saved.order_no} · ${money(saved.total_due)}`)
      navigate(`/orders/${saved.order_id}?receipt=1`, { replace: true })
    } catch (e) {
      setError((e as ApiError).message)
    } finally {
      setSaving(false)
    }
  }

  if (editing && !order && !error) return <Loader />

  return (
    <div className="fade-in">
      <PageHeader title={editing ? `Edit ${order?.order_no ?? ''}` : 'New order'} subtitle={editing ? 'Change items and quantities – totals are recalculated' : 'Choose the service type, then add items row by row'}
        actions={<Button variant="secondary" icon={<ArrowLeft size={16} />} onClick={() => navigate(-1)}>Back</Button>} />

      <div className="card card-pad order-form">
        <div className="form-grid">
          {isSuper && !editing && (
            <div className="field"><label>Tenant</label>
              <select className="select" value={tenantId ?? ''} onChange={(e) => { setTenantId(Number(e.target.value) || undefined); setCustomer(null); setServiceId(null); setLines(Array.from({ length: FIRST_ROWS }, blankLine)) }}>
                <option value="">Select tenant</option>{tenants.options.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          )}
          {!editing && isTenantWide && (
            <div className="field"><label>Branch<span className="req">*</span></label>
              <select className="select" value={instId} onChange={(e) => setInstId(e.target.value)}>
                <option value="">Select branch</option>{branches.options.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
              </select>
            </div>
          )}
          <div className="field full"><label>Customer<span className="req">*</span></label>
            {editing ? <b>{customer?.label}</b> : <CustomerPicker value={customer} onChange={setCustomer} tenantId={isSuper ? tenantId : undefined} />}
            {!editing && customer && prev && (prev.total > 0
              ? <div className="prev-balance" role="status"><span>Previous balance{prev.count > 1 ? ` · ${prev.count} unpaid orders` : ' · 1 unpaid order'}</span><b className="mono">{money(prev.total)}</b></div>
              : <small className="cell-sub">No previous balance</small>)}
          </div>
          {!editing && (
            <div className={`field ${mode === 'PICKUP' ? '' : 'full'}`}><label>How it arrived</label>
              <select className="select" value={mode} onChange={(e) => { setMode(e.target.value); if (e.target.value === 'WALK_IN') setBookingId('') }}>
                <option value="WALK_IN">Walk in</option><option value="PICKUP">Pickup</option>
              </select>
            </div>
          )}
          {!editing && mode === 'PICKUP' && (
            <div className="field"><label>From booking</label>
              <select className="select" value={bookingId} onChange={(e) => setBookingId(e.target.value)} disabled={!bookings.length}>
                <option value="">{bookings.length ? 'None' : 'No picked-up booking'}</option>
                {bookings.map((b) => <option key={b.booking_id} value={b.booking_id}>#{b.booking_id} · {date(b.booking_date)}</option>)}
              </select>
            </div>
          )}
        </div>

        <div className="section-label">Service type</div>
        {!matrix ? <div className="muted">{tenantId ? 'Loading price list…' : 'Select a tenant first.'}</div>
          : !services.length ? <EmptyState title="No prices yet" message="Set rates under Item service prices first." />
          : (
            <div className="service-chips" role="radiogroup" aria-label="Service type">
              {services.map((sv) => (
                <label key={sv.service_type_id} className={`service-chip ${serviceId === sv.service_type_id ? 'on' : ''}`}
                  title={[sv.service_type_name, sv.service_local_name].filter(Boolean).join(' · ')}>
                  <input type="radio" name="service_type" checked={serviceId === sv.service_type_id} onChange={() => selectService(sv.service_type_id)} />
                  <b>{sv.service_type_name}</b>
                </label>
              ))}
            </div>
          )}

        {/* price list and cart side by side, sized to the screen; each scrolls inside its own box */}
        <div className={`order-work ${matrix && serviceId ? '' : 'single'}`}>
        {matrix && !!serviceId && (
          <div className="price-list">
            <div className="price-list-top">
              <div className="section-label" style={{ margin: 0 }}>Item price list</div>
              <input className="input" placeholder="Search item, code or local name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search items" />
            </div>
            <div className="price-box" aria-label="Item price list">
              {!listItems.length ? <div className="muted" style={{ padding: 16 }}>{q ? 'Nothing matches the search.' : 'No prices for this service.'}</div> : (
                <div className="pick-grid">
                  {listItems.map((i) => {
                    const n = lines.find((l) => l.item_id === i.item_id)?.nos
                    return (
                      <button type="button" key={i.item_id} className={`pick-card ${n ? 'in' : ''}`} onClick={() => addItem(i.item_id)} title={`Add ${withLocal(i.item_name, i.local_name)}`}>
                        {n && <span className="pick-card-qty">{n}</span>}
                        <ItemIcon icon={i.icon} name={i.item_name} size={44} />
                        <b>{i.item_name}</b>
                        {i.local_name && <span className="cell-sub">{i.local_name}</span>}
                        <span className="pick-card-rate mono">{i.dynamic_price && !Number(matrix.rates[`${i.item_id}-${serviceId}`]?.rate) ? 'Dynamic' : money(matrix.rates[`${i.item_id}-${serviceId}`]?.rate)}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="order-cart">
        <div className="price-list-top">
          <div className="section-label" style={{ margin: 0 }}>Cart · {filled.length} {filled.length === 1 ? 'item' : 'items'}</div>
          <Button variant="secondary" size="sm" icon={<Plus size={15} />} onClick={() => setLines((ls) => [...ls, blankLine()])}>Add row</Button>
        </div>
        <div className="order-lines">
          <div className="ol-row ol-head"><span>Item</span><span>Rate</span><span>Qty</span><span>Price</span><span /></div>
          {lines.map((l) => {
            const p = priced.get(l.key)
            const value = l.item_id && l.service_type_id ? `${l.item_id}-${l.service_type_id}` : ''
            const lost = value && !choices.some((c) => c.value === value)
            return (
              <div key={l.key} className="ol-row">
                <div className="ol-item-cell">
                {(() => { const it = l.item_id ? matrix?.items.find((i) => i.item_id === l.item_id) : undefined
                  return it ? <ItemIcon icon={it.icon} name={it.item_name} size={40} /> : <span className="ol-icon-blank" aria-hidden /> })()}
                <select className={`select ol-item ${lost ? 'invalid' : ''}`} aria-label="Item" value={value} disabled={!serviceId} onChange={(e) => chooseItem(l.key, e.target.value)}>
                  <option value="">{serviceId ? 'Choose an item' : 'Choose a service type first'}</option>
                  {choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  {lost && <option value={value}>{matrix?.items.find((i) => i.item_id === l.item_id)?.item_name ?? 'Item'} (no price for this service)</option>}
                </select>
                </div>
                <label className="ol-cell"><span className="ol-cap">Rate</span>
                  {p?.item?.dynamic_price
                    ? <input className={`input rate-dynamic ${!(Number(l.rate) > 0) ? 'invalid' : ''}`} inputMode="decimal" placeholder="Rate" value={l.rate ?? ''} aria-label="Rate"
                        title="Dynamic price: type the rate" onChange={(e) => updateLine(l.key, { rate: decimal(e.target.value) })} />
                    : <input className="input" readOnly tabIndex={-1} placeholder="Rate" value={p ? money(p.rate, false) : ''} aria-label="Rate" title="Rate from the price list" />}</label>
                <label className="ol-cell"><span className="ol-cap">Qty</span>
                  <input className={`input ${l.nos !== '' && !(Number(l.nos) > 0) ? 'invalid' : ''}`} inputMode={p?.item?.dynamic_sized ? 'decimal' : 'numeric'} value={l.nos} aria-label="Quantity"
                    title={p?.item?.dynamic_sized ? 'Dynamic sized: decimals allowed' : 'Whole number'}
                    onChange={(e) => updateLine(l.key, { nos: qty(e.target.value, p?.item?.dynamic_sized) })} /></label>
                <div className="ol-cell ol-price"><span className="ol-cap">Price</span>
                  <b className="mono" title={p ? `Base ${money(p.base, false)} · adj ${money(p.adj, false)} · tax ${money(p.tax, false)}` : undefined}>{p ? money(p.base + p.adj, false) : '—'}</b></div>
                <Button variant="secondary" size="sm" className="ol-remove" onClick={() => removeLine(l.key)}>Remove</Button>
              </div>
            )
          })}
        </div>
        </div>
        </div>

        {error && <div className="form-error">{error}</div>}

        <div className="order-foot">
          <span />
          <div className="order-total">
            <span>Total before tax</span>
            <b className="mono">{money(totals.base + totals.adj, false)}</b>
            {totals.tax > 0 && <small>+ tax {money(totals.tax, false)} = <b>{money(totals.cost)}</b></small>}
            {editing && order && Number(order.advance) > 0 && <small>Already paid {money(order.advance)} · balance {money(r2(totals.cost - Number(order.advance)))}</small>}
            {!editing && (Number(advance) > 0 || Number(discount) > 0) && <small>{Number(discount) > 0 && <>Discount {money(Number(discount))} · </>}Advance {money(Number(advance || 0))} · balance <b>{money(r2(totals.cost - Number(advance || 0) - Number(discount || 0)))}</b></small>}
          </div>
          <Button icon={<Save size={16} />} loading={saving} onClick={submit}>{editing ? 'Save changes' : 'Save order'}</Button>
        </div>

        <div className="form-grid">
          {!editing && <>
            <div className="field"><label>Advance collected</label>
              <input type="number" min="0" step="0.01" className="input" value={advance} onChange={(e) => setAdvance(e.target.value)} onFocus={(e) => e.target.select()} /></div>
            <div className="field"><label>Discount</label>
              <input type="number" min="0" step="0.01" className="input" placeholder="0.00" value={discount} onChange={(e) => setDiscount(e.target.value)} onFocus={(e) => e.target.select()} /></div>
            <div className="field"><label>Method</label>
              <select className="select" value={tranType} onChange={(e) => setTranType(e.target.value)}>{['CASH', 'CARD', 'FARWAN', 'CHEQUE'].map((t) => <option key={t}>{t}</option>)}</select></div>
          </>}
          <div className="field"><label>Delivery on</label><DateInput value={deliveryOn} onChange={setDeliveryOn} /></div>
        </div>
      </div>
    </div>
  )
}
