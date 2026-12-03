import { ArrowLeftRight, Boxes, FlaskConical, History, Plus, Ruler, ShoppingCart, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { CrudPage } from '../components/crud/CrudPage'
import type { ResourceConfig } from '../components/crud/types'
import { Button } from '../components/ui/Button'
import { DateInput } from '../components/ui/DateInput'
import { Modal } from '../components/ui/Modal'
import { materialsConfig, stockConfig, stockTxnConfig, unitsConfig } from '../config/resources'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLookup } from '../hooks/useLookup'
import { http } from '../services/api'
import { invalidateLookups } from '../services/lookups.service'
import type { ApiError, Row } from '../types'
import { date, money, num, today } from '../utils/format'
import { TabbedPage } from './TabbedPage'

const PURCHASE_ROWS = 5
const blankPurchaseLine = () => ({ material_id: '', unit_id: '', quantity: '', rate: '' })

interface PurchaseForm {
  tenant_id: string; inst_id: string; supplier_id: string; purchase_date: string; supplier_reference_no: string
  details: { material_id: string; unit_id: string; quantity: string; rate: string }[]
}

function NewPurchase({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const { isSuper, isTenantWide } = useAuth()
  const toast = useToast()
  const { register, control, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<PurchaseForm>({
    defaultValues: { tenant_id: '', inst_id: '', supplier_id: '', purchase_date: today(), supplier_reference_no: '', details: Array.from({ length: PURCHASE_ROWS }, blankPurchaseLine) },
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'details' })
  const tenantId = watch('tenant_id')
  const scope = isSuper ? { tenant_id: tenantId || undefined } : {}
  const tenants = useLookup(isSuper ? 'tenants' : undefined)
  const branches = useLookup(isTenantWide ? 'branches' : undefined, scope)
  const suppliers = useLookup('suppliers', scope)
  const materials = useLookup('materials', scope)
  const units = useLookup('units')
  const lines = watch('details')
  const total = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.rate) || 0), 0)

  const submit = async (v: PurchaseForm) => {
    const used = v.details.filter((d) => d.material_id)
    if (!used.length) { toast.error('Add at least one material line'); return }
    try {
      await http.post('/purchases/', {
        supplier_id: Number(v.supplier_id), purchase_date: v.purchase_date, supplier_reference_no: v.supplier_reference_no || null,
        ...(isSuper && v.tenant_id ? { tenant_id: Number(v.tenant_id) } : {}), ...(isTenantWide && v.inst_id ? { inst_id: Number(v.inst_id) } : {}),
        details: used.map((d) => ({ material_id: Number(d.material_id), unit_id: Number(d.unit_id), quantity: d.quantity, rate: d.rate })),
      })
      invalidateLookups('open-purchases')
      toast.success('Purchase recorded', `Stock updated · ${money(total)}`)
      onSaved()
    } catch (e) { toast.error('Could not save purchase', (e as ApiError).message) }
  }
  const req = { required: 'Required' }
  /** a line is in use once a material is chosen; blank lines are skipped on save */
  const inUse = (all: PurchaseForm, i: number) => !!all.details[i]?.material_id
  const lineRules = (i: number) => ({
    unit: { validate: (v: string, all: PurchaseForm) => !inUse(all, i) || !!v || 'Unit required' },
    qty: { validate: (v: string, all: PurchaseForm) => !inUse(all, i) || Number(v) > 0 || 'Qty > 0' },
    rate: { validate: (v: string, all: PurchaseForm) => !inUse(all, i) || (v !== '' && Number(v) >= 0) || 'Rate required' },
  })
  return (
    <Modal open={open} title="New purchase" variant="drawer" wide onClose={onClose}
      footer={<><span className="cell-title" style={{ marginRight: 'auto' }}>Total {money(total)}</span><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={isSubmitting} onClick={handleSubmit(submit)}>Save purchase</Button></>}>
      <form className="form-grid" onSubmit={handleSubmit(submit)}>
        {isSuper && <div className="field"><label>Tenant<span className="req">*</span></label><select className="select" {...register('tenant_id', req)}><option value="">Select</option>{tenants.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>{errors.tenant_id && <span className="field-error">{errors.tenant_id.message}</span>}</div>}
        {isTenantWide && <div className="field"><label>Branch<span className="req">*</span></label><select className="select" {...register('inst_id', req)}><option value="">Select</option>{branches.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>{errors.inst_id && <span className="field-error">{errors.inst_id.message}</span>}</div>}
        <div className="field"><label>Supplier<span className="req">*</span></label><select className="select" {...register('supplier_id', req)}><option value="">Select</option>{suppliers.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>{errors.supplier_id && <span className="field-error">{errors.supplier_id.message}</span>}</div>
        <div className="field"><label>Purchase date<span className="req">*</span></label><Controller name="purchase_date" control={control} rules={req} render={({ field }) => (
          <DateInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} invalid={!!errors.purchase_date} />)} />{errors.purchase_date && <span className="field-error">{errors.purchase_date.message}</span>}</div>
        <div className="field"><label>Supplier invoice no.</label><input className="input" {...register('supplier_reference_no')} /></div>
        <div className="field full">
          <label>Materials</label>
          <div className="table-wrap"><table className="table lines-table">
            <thead><tr><th>Material</th><th>Unit</th><th className="right">Qty</th><th className="right">Rate</th><th className="right">Amount</th><th /></tr></thead>
            <tbody>{fields.map((f, i) => (
              <tr key={f.id}>
                <td><select className="select" {...register(`details.${i}.material_id`)}><option value="">Material</option>{materials.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></td>
                <td><select className="select" {...register(`details.${i}.unit_id`, lineRules(i).unit)}><option value="">Unit</option>{units.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></td>
                <td><input className="input right" inputMode="decimal" placeholder="0" {...register(`details.${i}.quantity`, lineRules(i).qty)} /></td>
                <td><input className="input right" inputMode="decimal" placeholder="0.00" {...register(`details.${i}.rate`, lineRules(i).rate)} /></td>
                <td className="right mono">{money((Number(lines[i]?.quantity) || 0) * (Number(lines[i]?.rate) || 0), false)}</td>
                <td><Button variant="ghost" size="sm" iconOnly disabled={fields.length === 1} icon={<Trash2 size={15} color="var(--danger)" />} onClick={() => remove(i)} aria-label="Remove line" /></td>
              </tr>))}
            </tbody>
          </table></div>
          {errors.details && <span className="field-error">Complete each line you use: unit, quantity &gt; 0 and rate. Leave unused lines blank.</span>}
          <div><Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => append(blankPurchaseLine())}>Add line</Button></div>
        </div>
      </form>
    </Modal>
  )
}

const purchasesConfig: ResourceConfig = {
  title: 'Purchases', singular: 'Purchase', subtitle: 'Stock received from suppliers', endpoint: 'purchases', idKey: 'purchase_id',
  screen: '/inventory', canCreate: false, canEdit: false, deleteLabel: 'Cancel purchase', defaultOrdering: '-purchase_id',
  label: (r) => `#${r.purchase_id} ${r.supplier_name ?? ''}`, searchPlaceholder: 'Supplier, invoice no…',
  filters: [{ name: 'supplier_id', label: 'Suppliers', lookup: 'suppliers' }],
  dateFilter: { column: 'purchase_date', label: 'From' },
  columns: [
    { key: 'purchase_id', header: 'Purchase', primary: true, sortKey: 'purchase_date', render: (r) => <div><div className="cell-title">#{r.purchase_id} · {r.supplier_name}</div><div className="cell-sub">{date(r.purchase_date)}{r.supplier_reference_no ? ` · Inv ${r.supplier_reference_no}` : ''}</div></div> },
    { key: 'inst_name', header: 'Branch', hideOnMobile: true },
    { key: 'total_amount', header: 'Total', align: 'right', render: (r) => <b className="mono">{money(r.total_amount)}</b> },
    { key: 'paid_amount', header: 'Paid', align: 'right', hideOnMobile: true, render: (r) => money(r.paid_amount) },
    { key: 'balance', header: 'Balance', align: 'right', render: (r) => <span className={`badge plain mono ${Number(r.balance) > 0 ? 'b-amber' : 'b-green'}`}>{money(r.balance)}</span> },
    { key: 'active', header: 'Status', render: (r) => <span className={`badge ${r.active ? 'b-green' : 'b-slate'}`}>{r.active ? 'Active' : 'Cancelled'}</span> },
  ],
  fields: [{ name: 'active', label: 'Active', type: 'switch' }],
  detail: (r) => [['Supplier', r.supplier_name], ['Date', date(r.purchase_date)], ['Invoice', r.supplier_reference_no], ['Branch', r.inst_name],
    ['Lines', <div>{(r.details ?? []).map((d: Row) => <div key={d.purchase_det_id}>{d.material_name}: {num(d.quantity, 3)} {d.unit_name} × {money(d.rate, false)} = <b>{money(d.price, false)}</b></div>)}</div>],
    ['Total', money(r.total_amount)], ['Paid', money(r.paid_amount)], ['Balance', money(r.balance)]],
}

const distributionsConfig: ResourceConfig = {
  title: 'Distributions', singular: 'Distribution', subtitle: 'Material issued to the wash floor (reduces stock)', endpoint: 'distributions',
  idKey: 'dist_id', screen: '/inventory', scope: 'branch', canEdit: false, deleteLabel: 'Reverse', defaultOrdering: '-dist_id',
  label: (r) => `${r.material_name} ${num(r.quantity, 3)}`,
  filters: [{ name: 'material_id', label: 'Materials', lookup: 'materials' }],
  columns: [
    { key: 'material_name', header: 'Material', primary: true, render: (r) => <div><div className="cell-title">{r.material_name}</div><div className="cell-sub">{date(r.distributed_date)}</div></div> },
    { key: 'quantity', header: 'Quantity', align: 'right', render: (r) => `${num(r.quantity, 3)} ${r.unit_name ?? ''}` },
    { key: 'inst_name', header: 'Branch' },
    { key: 'active', header: 'Status', render: (r) => <span className={`badge ${r.active ? 'b-green' : 'b-slate'}`}>{r.active ? 'Issued' : 'Reversed'}</span> },
  ],
  fields: [
    { name: 'material_id', label: 'Material', type: 'select', lookup: 'materials', required: true, lookupParamsFrom: { tenant_id: 'tenant_id' } },
    { name: 'unit_id', label: 'Unit', type: 'select', lookup: 'units' },
    { name: 'quantity', label: 'Quantity', type: 'decimal', required: true, min: 0.001, step: '0.001' },
    { name: 'distributed_date', label: 'Date', type: 'date', required: true, defaultValue: today() },
    { name: 'active', label: 'Active', type: 'switch', createOnly: true, defaultValue: true },
  ],
}

function PurchasesTab() {
  const { rights } = useAuth()
  const [open, setOpen] = useState(false)
  const [version, setVersion] = useState(0)
  return (
    <>
      {rights('/inventory').can_add && <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <Button icon={<ShoppingCart size={16} />} onClick={() => setOpen(true)}>New purchase</Button></div>}
      <CrudPage key={version} config={purchasesConfig} embedded />
      {open && <NewPurchase open onClose={() => setOpen(false)} onSaved={() => { setOpen(false); setVersion((v) => v + 1) }} />}
    </>
  )
}

export default function InventoryPage() {
  return <TabbedPage title="Inventory" subtitle="Detergents & consumables: purchases, issues and stock" tabs={[
    { key: 'stock', label: 'Stock', icon: <Boxes size={15} />, config: stockConfig },
    { key: 'purchases', label: 'Purchases', icon: <ShoppingCart size={15} />, render: () => <PurchasesTab /> },
    { key: 'distributions', label: 'Distributions', icon: <ArrowLeftRight size={15} />, config: distributionsConfig },
    { key: 'materials', label: 'Materials', icon: <FlaskConical size={15} />, config: materialsConfig },
    { key: 'units', label: 'Units', icon: <Ruler size={15} />, config: unitsConfig },
    { key: 'ledger', label: 'Ledger', icon: <History size={15} />, config: stockTxnConfig },
  ]} />
}

