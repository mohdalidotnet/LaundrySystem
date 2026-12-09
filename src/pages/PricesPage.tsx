import { RotateCcw, Save, Search, Tags } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ItemIcon } from '../components/ItemIcon'
import { Button } from '../components/ui/Button'
import { EmptyState, Loader, PageHeader } from '../components/ui/Misc'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLookup } from '../hooks/useLookup'
import { useIsMobile } from '../hooks/useMediaQuery'
import { pricesApi } from '../services/domain.service'
import type { ApiError, Row } from '../types'

interface Matrix { tenant_id: number; items: Row[]; services: Row[]; rates: Record<string, { price_id: number; rate: number; active: boolean }> }

export default function PricesPage() {
  const { isSuper, user, rights } = useAuth()
  const toast = useToast()
  const tenants = useLookup(isSuper ? 'tenants' : undefined)
  const [tenantId, setTenantId] = useState<string>(isSuper ? '' : String(user?.tenant_id ?? ''))
  const [data, setData] = useState<Matrix | null>(null)
  const [loading, setLoading] = useState(false)
  const [dirty, setDirty] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const canEdit = rights('/prices').can_edit || rights('/prices').can_add

  useEffect(() => { if (isSuper && !tenantId && tenants.options[0]) setTenantId(String(tenants.options[0].value)) }, [isSuper, tenantId, tenants.options])

  const load = useCallback(async () => {
    if (!tenantId) return
    setLoading(true)
    try { setData(await pricesApi.matrix(isSuper ? { tenant_id: tenantId } : undefined) as unknown as Matrix); setDirty({}) }
    catch (e) { toast.error('Could not load prices', (e as ApiError).message) } finally { setLoading(false) }
  }, [tenantId, isSuper, toast])
  useEffect(() => { void load() }, [load])

  const items = useMemo(() => (data?.items ?? []).filter((i) => !search || `${i.item_name} ${i.item_code ?? ''} ${i.local_name ?? ''}`.toLowerCase().includes(search.toLowerCase())), [data, search])
  const value = (key: string) => dirty[key] ?? (data?.rates[key]?.active ? String(data.rates[key].rate) : '')
  const changes = Object.keys(dirty).length
  const isMobile = useIsMobile()
  const adj = (sv: Row) => Number(sv.extra_percent) > 0 ? `+${Number(sv.extra_percent)}%` : Number(sv.reduction_percent) > 0 ? `−${Number(sv.reduction_percent)}%` : ''
  const itemSub = (i: Row) => [i.item_code, i.local_name, Number(i.tax_percent) ? `Tax ${Number(i.tax_percent)}%` : null].filter(Boolean).join(' · ')
  const itemTitle = (i: Row) => <div className="cell-title" title={i.item_name}><ItemIcon icon={i.icon} name={i.item_name} size={28} /><span>{i.item_name}</span>{i.dynamic_price && <span className="price-tag" title="Dynamic price: rate 0 allowed, typed on the sale">Dynamic</span>}</div>
  const cell = (key: string) => (
    <input className={`price-input ${key in dirty ? 'dirty' : ''}`} inputMode="decimal" disabled={!canEdit} aria-label={`Rate ${key}`}
      value={value(key)} placeholder="—" onChange={(e) => setDirty((d) => ({ ...d, [key]: e.target.value.replace(/[^0-9.]/g, '') }))} />
  )

  const save = async () => {
    const rows: Row[] = []
    for (const [key, v] of Object.entries(dirty)) {
      const [item_id, service_id] = key.split('-').map(Number)
      const existing = data?.rates[key]
      if (v === '' && !existing) continue
      if (v !== '' && (isNaN(Number(v)) || Number(v) < 0)) { toast.error('Invalid rate', `Check the value for cell ${key}`); return }
      const it = data?.items.find((x) => Number(x.item_id) === item_id)
      if (v !== '' && Number(v) === 0 && !it?.dynamic_price) { toast.error('Rate 0 not allowed', `${it?.item_name ?? 'This item'}: rate 0 is allowed only for items marked Dynamic price (Catalogue).`); return }
      rows.push({ item_id, service_id, rate: v === '' ? Number(existing?.rate ?? 0) : Number(v), active: v !== '' })
    }
    if (!rows.length) { setDirty({}); return }
    setSaving(true)
    try { await pricesApi.upsert(rows, isSuper ? Number(tenantId) : undefined); toast.success('Prices saved', `${rows.length} rate(s) updated`); await load() }
    catch (e) { toast.error('Save failed', (e as ApiError).message) } finally { setSaving(false) }
  }

  return (
    <div className="fade-in">
      <PageHeader title="Price list" subtitle="Rate per item for each service type. Clear a cell to stop offering it."
        actions={canEdit && <>
          <Button variant="secondary" icon={<RotateCcw size={15} />} disabled={!changes} onClick={() => setDirty({})}>Discard</Button>
          <Button icon={<Save size={15} />} disabled={!changes} loading={saving} onClick={save}>Save{changes ? ` (${changes})` : ''}</Button>
        </>} />
      <div className="card">
        <div className="toolbar">
          <div className="input-icon search"><Search size={16} /><input className="input" placeholder="Find item…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          {isSuper && <select className="select" value={tenantId} onChange={(e) => setTenantId(e.target.value)} aria-label="Tenant">
            {tenants.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}
        </div>
        {(loading && !data) || (!data && !!tenantId) || (isSuper && !tenantId && tenants.loading) ? <Loader /> : !data || !data.items.length || !data.services.length
          ? <EmptyState icon={<Tags size={24} />} title="No catalog yet" message="Add items and service types under Catalog first." />
          : !items.length ? <EmptyState icon={<Search size={24} />} title="No matching items" />
          : isMobile ? (
            <div className="price-cards">
              {items.map((i) => (
                <div key={i.item_id} className="price-card">
                  <div className="price-card-head">{itemTitle(i)}<div className="cell-sub">{itemSub(i)}</div></div>
                  <div className="price-card-grid">
                    {data.services.map((s) => {
                      const key = `${i.item_id}-${s.service_type_id}`
                      return <label key={key} className="price-cell"><span>{s.service_type_name}<small>{adj(s)}</small></span>{cell(key)}</label>
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
            <div className="price-table-wrap">
            <table className="table price-grid" style={{ minWidth: 260 + data.services.length * 132 }}>
              <colgroup><col className="price-grid-item" />{data.services.map((s) => <col key={s.service_type_id} className="price-grid-svc" />)}</colgroup>
              <thead><tr><th>Item</th>{data.services.map((s) => (
                <th key={s.service_type_id} title={[s.service_type_name, s.service_local_name].filter(Boolean).join(' · ')}>{s.service_type_name}{adj(s) && <div className="cell-sub">{adj(s)}</div>}</th>))}</tr></thead>
              <tbody>{items.map((i) => (
                <tr key={i.item_id}>
                  <td>{itemTitle(i)}<div className="cell-sub">{itemSub(i)}</div></td>
                  {data.services.map((s) => { const key = `${i.item_id}-${s.service_type_id}`; return <td key={key}>{cell(key)}</td> })}
                </tr>))}
              </tbody>
            </table>
            </div>
            <div className="price-legend" style={{ paddingTop: 10 }}>
              <span>{items.length} items × {data.services.length} service types</span>
              <span>Empty cell = not offered</span>
              <span><span className="price-tag" style={{ marginLeft: 0 }}>Dynamic</span> rate 0 allowed, typed on the sale</span>
            </div>
            </>
          )}
      </div>
    </div>
  )
}
