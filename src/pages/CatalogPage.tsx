import { Building2, Layers, Shirt } from 'lucide-react'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { itemsConfig, serviceTypesConfig } from '../config/resources'
import { useAuth } from '../contexts/AuthContext'
import { useLookup } from '../hooks/useLookup'
import { TabbedPage } from './TabbedPage'

/**
 * laundary_item and service_types are stored per tenant (no inst_id column), so every branch of a
 * tenant shares one catalog. Choosing a branch shows the catalog that branch uses.
 */
function BranchSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { isSuper } = useAuth()
  const branches = useLookup('branches')
  const tenants = useLookup(isSuper ? 'tenants' : undefined)
  const tenantName = useMemo(() => new Map(tenants.options.map((t) => [Number(t.value), t.label])), [tenants.options])
  const selected = branches.options.find((b) => String(b.value) === value)
  return (
    <div className="catalog-branch">
      <div className="input-icon">
        <Building2 size={16} />
        <select className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Institution">
          <option value="">{isSuper ? 'All institutions' : 'All branches'}</option>
          {branches.options.map((b) => (
            <option key={b.value} value={b.value}>{isSuper && b.tenant_id ? `${b.label} · ${tenantName.get(b.tenant_id) ?? ''}` : b.label}</option>
          ))}
        </select>
      </div>
      {selected && <span className="field-help">Catalog shared by every branch of {isSuper ? tenantName.get(selected.tenant_id ?? 0) ?? 'this tenant' : 'your company'}</span>}
    </div>
  )
}

export default function CatalogPage() {
  const { isTenantWide } = useAuth()
  const [params, setParams] = useSearchParams()
  const branch = params.get('branch') ?? ''
  const initialFilters = branch ? { inst_id: branch } : undefined

  const setBranch = (v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set('branch', v); else next.delete('branch')
    setParams(next)
  }

  return <TabbedPage title="Catalog" subtitle="Garments and the services you offer"
    actions={isTenantWide && <BranchSelect value={branch} onChange={setBranch} />}
    tabs={[
      { key: 'items', label: 'Items', icon: <Shirt size={15} />, config: { ...itemsConfig, initialFilters }, instanceKey: branch },
      { key: 'services', label: 'Service types', icon: <Layers size={15} />, config: { ...serviceTypesConfig, initialFilters }, instanceKey: branch },
    ]} />
}
