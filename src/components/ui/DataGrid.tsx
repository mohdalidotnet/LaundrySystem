import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Row } from '../../types'
import { EmptyState } from './Misc'

export interface Column<T = Row> {
  key: string
  header: string
  render?: (row: T) => ReactNode
  sortKey?: string
  align?: 'left' | 'right' | 'center'
  width?: number | string
  /** shown as the title of the mobile card */
  primary?: boolean
  hideOnMobile?: boolean
}

interface Props<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string | number
  loading?: boolean
  ordering?: string
  onSort?: (key: string) => void
  onRowClick?: (row: T) => void
  actions?: (row: T) => ReactNode
  empty?: ReactNode
  /** row selection (checkbox column); omitted = no checkboxes */
  selected?: Set<string | number>
  onSelectedChange?: (next: Set<string | number>) => void
  /** rows that cannot be selected show a disabled checkbox */
  canSelect?: (row: T) => boolean
}

const value = <T,>(row: T, col: Column<T>) => (col.render ? col.render(row) : ((row as Row)[col.key] ?? '—'))

export function DataGrid<T>({ columns, rows, rowKey, loading, ordering, onSort, onRowClick, actions, empty, selected, onSelectedChange, canSelect }: Props<T>) {
  if (loading && !rows.length) {
    return <div style={{ padding: 20, display: 'grid', gap: 14 }}>{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton" style={{ width: `${90 - i * 6}%` }} />)}</div>
  }
  if (!rows.length) return <>{empty ?? <EmptyState message="Try changing the search or filters." />}</>
  const primary = columns.find((c) => c.primary) ?? columns[0]
  const secondary = columns.filter((c) => c !== primary && !c.hideOnMobile).slice(0, 6)
  const selectable = !!(selected && onSelectedChange)
  const pickable = rows.filter((r) => !canSelect || canSelect(r)).map(rowKey)
  const allOn = pickable.length > 0 && pickable.every((k) => selected?.has(k))
  const someOn = pickable.some((k) => selected?.has(k))
  const toggle = (k: string | number) => {
    const next = new Set(selected)
    if (next.has(k)) next.delete(k); else next.add(k)
    onSelectedChange?.(next)
  }
  const toggleAll = () => {
    const next = new Set(selected)
    pickable.forEach((k) => (allOn ? next.delete(k) : next.add(k)))
    onSelectedChange?.(next)
  }
  const box = (row: T) => {
    const k = rowKey(row)
    const ok = !canSelect || canSelect(row)
    return <input type="checkbox" className="row-check" aria-label="Select row" checked={!!selected?.has(k)} disabled={!ok}
      onClick={(e) => e.stopPropagation()} onChange={() => toggle(k)} />
  }

  return (
    <div style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .2s' }}>
      <div className="table-wrap responsive">
        <table className="table">
          <thead>
            <tr>
              {selectable && <th className="check-col"><input type="checkbox" className="row-check" aria-label="Select all on this page" checked={allOn}
                ref={(el) => { if (el) el.indeterminate = someOn && !allOn }} disabled={!pickable.length} onChange={toggleAll} /></th>}
              {columns.map((c) => {
                const active = ordering === c.sortKey || ordering === `-${c.sortKey}`
                return (
                  <th key={c.key} className={`${c.sortKey ? 'sortable' : ''} ${c.align ?? ''}`} style={{ width: c.width }}
                    onClick={() => c.sortKey && onSort?.(c.sortKey)}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {c.header}
                      {active && (ordering?.startsWith('-') ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                    </span>
                  </th>
                )
              })}
              {actions && <th className="right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)} className={`${onRowClick ? 'clickable' : ''} ${selected?.has(rowKey(row)) ? 'selected' : ''}`} onClick={() => onRowClick?.(row)}>
                {selectable && <td className="check-col" onClick={(e) => e.stopPropagation()}>{box(row)}</td>}
                {columns.map((c) => <td key={c.key} className={c.align ?? ''}>{value(row, c)}</td>)}
                {actions && <td className="right" onClick={(e) => e.stopPropagation()}><div className="row-actions">{actions(row)}</div></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="cards-list">
        {rows.map((row) => (
          <div key={rowKey(row)} className="m-card" onClick={() => onRowClick?.(row)} style={{ cursor: onRowClick ? 'pointer' : undefined }}>
            <div className="m-card-head">{selectable && <span onClick={(e) => e.stopPropagation()}>{box(row)}</span>}<div className="cell-title">{value(row, primary)}</div></div>
            <dl className="m-card-rows">
              {secondary.map((c) => <div key={c.key}><dt>{c.header}</dt><dd>{value(row, c)}</dd></div>)}
            </dl>
            {actions && <div className="m-card-actions" onClick={(e) => e.stopPropagation()}>{actions(row)}</div>}
          </div>
        ))}
      </div>
    </div>
  )
}

export function Pagination({ page, totalPages, count, pageSize, onPage, onPageSize }: {
  page: number; totalPages: number; count: number; pageSize: number; onPage: (p: number) => void; onPageSize?: (s: number) => void
}) {
  if (!count) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, count)
  const last = Math.max(1, totalPages)
  return (
    <div className="pager">
      <span className="muted">Showing <b>{from}–{to}</b> of <b>{count}</b></span>
      <div className="pager-btns">
        {onPageSize && (
          <select className="select pager-size" value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} aria-label="Rows per page">
            {[10, 20, 50, 100].map((s) => <option key={s} value={s}>{s} / page</option>)}
          </select>
        )}
        <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={15} />Previous</button>
        <label className="pager-page">Page
          <select className="select" value={Math.min(page, last)} onChange={(e) => onPage(Number(e.target.value))} aria-label="Go to page">
            {Array.from({ length: last }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          of {last}</label>
        <button className="btn btn-secondary btn-sm" disabled={page >= last} onClick={() => onPage(page + 1)}>Next<ChevronRight size={15} /></button>
      </div>
    </div>
  )
}
