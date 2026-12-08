import { Eye, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useList } from '../../hooks/useList'
import { useLookup } from '../../hooks/useLookup'
import { resource } from '../../services/crud.service'
import { invalidateLookups } from '../../services/lookups.service'
import { DateInput } from '../ui/DateInput'
import type { ApiError, Row } from '../../types'
import { titleCase } from '../../utils/format'
import { ActiveBadge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { DataGrid, Pagination } from '../ui/DataGrid'
import { KV, PageHeader } from '../ui/Misc'
import { Modal } from '../ui/Modal'
import { ResourceForm } from './ResourceForm'
import type { FieldDef, FilterDef, ResourceConfig } from './types'

function FilterSelect({ filter, value, onChange }: { filter: FilterDef; value: string; onChange: (v: string) => void }) {
  const { options } = useLookup(filter.lookup)
  const opts = filter.options ?? options
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label={filter.label}>
      <option value="">All {filter.label.toLowerCase()}</option>
      {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

/** Adds tenant / branch pickers for users who are not pinned to one (super admin / tenant admin). */
function useScopedFields(config: ResourceConfig): FieldDef[] {
  const { isSuper, isTenantWide } = useAuth()
  return useMemo(() => {
    const extra: FieldDef[] = []
    if (isSuper && (config.scope === 'tenant' || config.scope === 'branch')) {
      extra.push({ name: 'tenant_id', label: 'Tenant', type: 'select', lookup: 'tenants', required: true, createOnly: true })
    }
    if (isTenantWide && config.scope === 'branch') {
      extra.push({ name: 'inst_id', label: 'Branch', type: 'select', lookup: 'branches', required: true, createOnly: true,
        lookupParamsFrom: isSuper ? { tenant_id: 'tenant_id' } : undefined })
    }
    return [...extra, ...config.fields]
  }, [config, isSuper, isTenantWide])
}

export function CrudPage({ config, embedded = false }: { config: ResourceConfig; embedded?: boolean }) {
  const { rights } = useAuth()
  const toast = useToast()
  const r = rights(config.screen)
  const list = useList(config.endpoint, { ordering: config.defaultOrdering, filters: config.initialFilters })
  const fields = useScopedFields(config)
  const [editing, setEditing] = useState<Row | null | undefined>(undefined)
  const [viewing, setViewing] = useState<Row | null>(null)
  const [deleting, setDeleting] = useState<Row | null>(null)
  const hasActive = config.fields.some((f) => f.name === 'active')
  const label = (row: Row) => config.label?.(row) ?? `#${row[config.idKey]}`

  const canAdd = r.can_add && config.canCreate !== false
  const canEdit = r.can_edit && config.canEdit !== false
  const canDelete = r.can_delete && config.canDelete !== false

  const onSaved = (row: Row) => {
    toast.success(editing ? 'Changes saved' : `${config.singular} created`, label(row))
    setEditing(undefined)
    void list.reload()
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await resource(config.endpoint).remove(deleting[config.idKey])
      invalidateLookups()
      toast.success(`${config.singular} ${hasActive ? 'deactivated' : 'deleted'}`, label(deleting))
      void list.reload()
    } catch (e) {
      toast.error('Could not complete', (e as ApiError).message)
      throw e
    }
  }

  const detail = (row: Row): [string, ReactNode][] =>
    config.detail?.(row) ?? config.columns.map((c) => [c.header, c.render ? c.render(row) : (row[c.key] ?? '—')])

  const addBtn = canAdd && <Button icon={<Plus size={16} />} onClick={() => setEditing(null)}>Add {config.singular.toLowerCase()}</Button>

  return (
    <div className="fade-in">
      {!embedded && <PageHeader title={config.title} subtitle={config.subtitle} actions={addBtn} />}
      <div className="card">
        {embedded && (
          <div className="card-head">
            <div><h3>{config.title}</h3>{config.subtitle && <div className="cell-sub">{config.subtitle}</div>}</div>
            {addBtn}
          </div>
        )}
        <div className="toolbar">
          <div className="input-icon search">
            <Search size={16} />
            <input className="input" placeholder={config.searchPlaceholder ?? 'Search…'} value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
          </div>
          {config.filters?.map((f) => (
            <FilterSelect key={f.name} filter={f} value={String(list.filters[f.name] ?? '')} onChange={(v) => list.setFilter(f.name, v)} />
          ))}
          {config.dateFilter && (() => {
            const c = config.dateFilter.column
            const from = String(list.filters[`${c}_from`] ?? '')
            const to = String(list.filters[`${c}_to`] ?? '')
            return (
              <div className="date-range" role="group" aria-label={`${config.dateFilter.label ?? 'Date'} range`}>
                <label><span>{config.dateFilter.label ?? 'From'}</span>
                  <DateInput value={from} max={to || undefined} onChange={(v) => list.setFilter(`${c}_from`, v)} aria-label="From date" /></label>
                <label><span>To</span>
                  <DateInput value={to} min={from || undefined} onChange={(v) => list.setFilter(`${c}_to`, v)} aria-label="To date" /></label>
                {(from || to) && <Button variant="ghost" size="sm" onClick={() => { list.setFilter(`${c}_from`, ''); list.setFilter(`${c}_to`, '') }}>Clear dates</Button>}
              </div>
            )
          })()}
          {hasActive && (
            <select className="select" value={String(list.filters.active ?? '')} onChange={(e) => list.setFilter('active', e.target.value)} aria-label="Status">
              <option value="">Any status</option><option value="true">Active</option><option value="false">Inactive</option>
            </select>
          )}
          {config.toolbar?.(() => void list.reload())}
          <Button variant="secondary" iconOnly onClick={() => list.reload()} aria-label="Refresh" icon={<RefreshCw size={16} />} />
        </div>
        {config.chips && (
          <div className="toolbar chips" style={{ paddingTop: 10, paddingBottom: 10 }} role="group" aria-label="Filter by status">
            {[{ value: '', label: config.chips.allLabel ?? 'All' }, ...config.chips.options].map((c) => (
              <button key={String(c.value)} type="button" aria-pressed={String(list.filters[config.chips!.name] ?? '') === String(c.value)}
                className={`chip ${String(list.filters[config.chips!.name] ?? '') === String(c.value) ? 'active' : ''}`}
                onClick={() => list.setFilter(config.chips!.name, String(c.value))}>{c.label}</button>
            ))}
          </div>
        )}
        {list.error && <div className="form-error" style={{ margin: 16 }}>{list.error.message}</div>}
        <DataGrid
          columns={config.columns}
          rows={list.rows}
          rowKey={(row) => row[config.idKey]}
          loading={list.loading}
          ordering={list.ordering}
          onSort={list.toggleOrdering}
          onRowClick={(row) => setViewing(row)}
          actions={(row) => (
            <>
              {config.rowActions?.(row, list.reload)}
              <Button variant="ghost" size="sm" iconOnly icon={<Eye size={15} />} onClick={() => setViewing(row)} aria-label="View" title="View" />
              {canEdit && <Button variant="ghost" size="sm" iconOnly icon={<Pencil size={15} />} onClick={() => setEditing(row)} aria-label="Edit" title="Edit" />}
              {canDelete && (!hasActive || row.active) && (
                <Button variant="ghost" size="sm" iconOnly icon={<Trash2 size={15} color="var(--danger)" />} onClick={() => setDeleting(row)}
                  aria-label={config.deleteLabel ?? 'Deactivate'} title={config.deleteLabel ?? 'Deactivate'} />
              )}
            </>
          )}
        />
        {list.data && (
          <Pagination page={list.page} totalPages={list.data.total_pages} count={list.data.count} pageSize={list.pageSize}
            onPage={list.setPage} onPageSize={list.setPageSize} />
        )}
      </div>

      {editing !== undefined && (
        <ResourceForm key={editing ? editing[config.idKey] : 'new'} config={config} fields={fields} row={editing} open
          onClose={() => setEditing(undefined)} onSaved={onSaved} />
      )}

      <Modal open={!!viewing} variant="drawer" title={viewing ? `${config.singular} · ${label(viewing)}` : ''} onClose={() => setViewing(null)}
        footer={viewing && canEdit ? <Button icon={<Pencil size={15} />} onClick={() => { setEditing(viewing); setViewing(null) }}>Edit</Button> : undefined}>
        {viewing && <KV items={[...detail(viewing), ...(hasActive && !config.columns.some((c) => c.key === 'active') ? [['Status', <ActiveBadge active={!!viewing.active} />] as [string, ReactNode]] : [])]} />}
      </Modal>

      <ConfirmDialog open={!!deleting} title={`${config.deleteLabel ?? (hasActive ? 'Deactivate' : 'Delete')} ${config.singular.toLowerCase()}?`}
        message={<>{titleCase(config.singular)} <b>{deleting && label(deleting)}</b> will be {hasActive ? 'marked inactive. Existing records keep referring to it.' : 'removed.'}</>}
        confirmLabel={config.deleteLabel ?? (hasActive ? 'Deactivate' : 'Delete')} onConfirm={remove} onClose={() => setDeleting(null)} />
    </div>
  )
}
