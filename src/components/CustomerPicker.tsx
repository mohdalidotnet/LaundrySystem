import { Search, UserPlus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { customersConfig } from '../config/resources'
import { useDebounce } from '../hooks/useDebounce'
import { useLookup } from '../hooks/useLookup'
import type { Option, Row } from '../types'
import { ResourceForm } from './crud/ResourceForm'
import { Button } from './ui/Button'

/**
 * Search existing customers by name or mobile, or add a new one without leaving the screen.
 * `onCreated` receives the full customer row of a newly added customer.
 */
export function CustomerPicker({ value, onChange, tenantId, invalid, onCreated, allowAdd = true }: {
  value: Option | null; onChange: (o: Option | null) => void; tenantId?: number; invalid?: boolean; onCreated?: (c: Row) => void
  /** false: pick only (e.g. report parameters), no "New customer" */
  allowAdd?: boolean
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const dq = useDebounce(q, 250)
  const { options, loading } = useLookup(open ? 'customers' : undefined, { q: dq || undefined, limit: 20, tenant_id: tenantId })
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  // prefill the new-customer form with what was typed: digits → mobile, text → name
  const typed = q.trim()
  const prefill: Row | null = typed ? (/^[+\d\s-]+$/.test(typed) ? { mobile: typed.replace(/\s/g, '') } : { customer_name: typed }) : null

  if (value) {
    return (
      <div className="picked-customer">
        <span className="avatar sm">{value.label[0]?.toUpperCase()}</span>
        <b>{value.label}</b>
        <Button variant="ghost" size="sm" iconOnly icon={<X size={16} />} onClick={() => onChange(null)} aria-label="Change customer" title="Change customer" />
      </div>
    )
  }
  return (
    <div ref={box} className="customer-picker">
      <div className="input-icon" style={{ flex: 1 }}>
        <Search size={16} />
        <input className={`input ${invalid ? 'invalid' : ''}`} placeholder="Search customer by name or mobile…" value={q}
          onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true) }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); if (e.key === 'Escape') setOpen(false) }} aria-label="Search customer" />
      </div>
      {allowAdd && <Button variant="secondary" icon={<UserPlus size={16} />} onClick={() => { setAdding(true); setOpen(false) }}>New customer</Button>}
      {open && (
        <div className="dropdown customer-results">
          {loading && <div className="cell-sub" style={{ padding: 10 }}>Searching…</div>}
          {!loading && !options.length && (
            <div style={{ padding: 10, display: 'grid', gap: 8 }}>
              <span className="cell-sub">No customer found{typed ? ` for “${typed}”` : ''}.</span>
              {allowAdd && <Button size="sm" variant="secondary" icon={<UserPlus size={14} />} onClick={() => { setAdding(true); setOpen(false) }}>Add {typed ? `“${typed}”` : 'a new customer'}</Button>}
            </div>
          )}
          {options.map((o) => (
            <button type="button" key={o.value} onClick={() => { onChange(o); setOpen(false); setQ('') }}>
              {o.label}{(o as Option & { customer_nature?: string }).customer_nature === 'HOUSE_DRIVER' && <span className="badge b-violet" style={{ marginLeft: 8 }}>House driver</span>}
            </button>
          ))}
        </div>
      )}
      {adding && (
        <ResourceForm config={customersConfig} fields={customersConfig.fields} row={null} initial={prefill ?? undefined} open
          onClose={() => setAdding(false)}
          onSaved={(c) => {
            setAdding(false); setQ('')
            onChange({ value: c.customer_id, label: `${c.customer_name} · ${c.mobile}`, tenant_id: c.tenant_id })
            onCreated?.(c)
          }} />
      )}
    </div>
  )
}
