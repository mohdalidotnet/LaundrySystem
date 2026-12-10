/* CRUD screen definitions. Field and column names are the real database column names. */
import { Wand2 } from 'lucide-react'
import { useState } from 'react'
import { ItemIcon } from '../components/ItemIcon'
import { PayBillsButton } from '../components/PayBills'
import { ActiveBadge, Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import type { FieldDef, ResourceConfig } from '../components/crud/types'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { http } from '../services/api'
import type { ApiError, Row } from '../types'
import { date, dateTime, money, num } from '../utils/format'

// CREDIT = not paid now (on account); money received is CASH / CARD / FARWAN / CHEQUE
const TRAN_TYPES = ['CASH', 'CARD', 'FARWAN', 'CHEQUE', 'CREDIT'].map((v) => ({ value: v, label: v }))
const PAY_MODES = TRAN_TYPES.filter((t) => t.value !== 'CREDIT')
const MOBILE = { value: /^\+?[0-9 ]{7,18}$/, message: 'Enter a valid phone number' }
const active: FieldDef = { name: 'active', label: 'Active', type: 'switch', defaultValue: true }
const activeCol = { key: 'active', header: 'Status', render: (r: Row) => <ActiveBadge active={r.active} /> }
const title = (main: string, sub?: string | null) => (
  <div><div className="cell-title">{main}</div>{sub && <div className="cell-sub">{sub}</div>}</div>
)

/* ------------------------------------------------------------------ customers */
export const customersConfig: ResourceConfig = {
  title: 'Customers', singular: 'Customer', subtitle: 'People who drop off or book pickups', endpoint: 'customers',
  idKey: 'customer_id', screen: '/customers', scope: 'tenant', defaultOrdering: '-customer_id',
  searchPlaceholder: 'Search name, mobile, street…', label: (r) => r.customer_name,
  columns: [
    { key: 'customer_name', header: 'Customer', primary: true, sortKey: 'customer_name', render: (r) => title(r.customer_name, r.email) },
    { key: 'mobile', header: 'Mobile', render: (r) => <span className="mono">{r.mobile}</span> },
    { key: 'whatsapp_no', header: 'WhatsApp', hideOnMobile: true },
    { key: 'customer_nature', header: 'Type', render: (r) => (r.customer_nature === 'HOUSE_DRIVER' ? 'House driver' : 'Normal') },
    { key: 'street', header: 'Area', render: (r) => [r.building_no, r.street, r.zone, r.landmark].filter(Boolean).join(', ') || '—' },
    { key: 'default_inst_name', header: 'Home branch' },
    activeCol,
  ],
  fields: [
    { name: 'customer_name', label: 'Full name', required: true, maxLength: 120 },
    { name: 'mobile', label: 'Mobile', type: 'tel', required: true, pattern: MOBILE },
    { name: 'whatsapp_no', label: 'WhatsApp', type: 'tel', pattern: MOBILE },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'default_inst_id', label: 'Home branch', type: 'select', lookup: 'branches' },
    { name: 'customer_nature', label: 'Customer nature', type: 'select', required: true, defaultValue: 'NORMAL',
      options: [{ value: 'NORMAL', label: 'Normal' }, { value: 'HOUSE_DRIVER', label: 'House driver' }] },
    { name: 'building_no', label: 'Building no.' },
    { name: 'street', label: 'Street' },
    { name: 'zone', label: 'Zone' },
    { name: 'landmark', label: 'Landmark' },
    { name: 'pobox', label: 'P.O. Box' },
    { name: 'address', label: 'Address', type: 'textarea' },
    { name: 'latitude', label: 'Latitude', type: 'decimal', step: '0.0000001', min: -90, max: 90, help: 'Map pin of the address' },
    { name: 'longitude', label: 'Longitude', type: 'decimal', step: '0.0000001', min: -180, max: 180 },
    active,
  ],
}

/* ------------------------------------------------------------------ catalog */
export const itemsConfig: ResourceConfig = {
  title: 'Items', singular: 'Item', subtitle: 'Garments and articles you process', endpoint: 'items', idKey: 'item_id',
  screen: '/catalog', scope: 'tenant', defaultOrdering: 'show_order', label: (r) => r.item_name, searchPlaceholder: 'Search code or name…',
  columns: [
    { key: 'show_order', header: 'Order', align: 'right', sortKey: 'show_order' },
    { key: 'icon', header: '', render: (r) => <ItemIcon icon={r.icon} name={r.item_name} size={34} /> },
    { key: 'item_code', header: 'Code', sortKey: 'item_code', render: (r) => <span className="badge b-slate plain mono">{r.item_code}</span> },
    { key: 'item_name', header: 'Item', primary: true, sortKey: 'item_name', render: (r) => title(r.item_name, r.local_name) },
    { key: 'cost', header: 'Cost', align: 'right', sortKey: 'cost', render: (r) => money(r.cost) },
    { key: 'tax_percent', header: 'Tax %', align: 'right', render: (r) => `${num(r.tax_percent, 2)}%` },
    { key: 'dynamic_price', header: 'Price', render: (r) => (r.dynamic_price ? <span className="badge b-amber">Dynamic</span> : <span className="cell-sub">Fixed</span>) },
    { key: 'dynamic_sized', header: 'Qty', render: (r) => (r.dynamic_sized ? <span className="badge b-amber">Decimal</span> : <span className="cell-sub">Whole</span>) },
    activeCol,
  ],
  fields: [
    { name: 'item_code', label: 'Item code', maxLength: 20, uppercase: true, readOnlyOnEdit: true, placeholder: 'Auto', help: 'Leave empty: numbered automatically' },
    { name: 'item_name', label: 'Item name', required: true, maxLength: 100 },
    { name: 'local_name', label: 'Local name', placeholder: 'e.g. Arabic name',
      suggest: { label: 'Auto local name', from: 'item_name', get: async (name) => (await http.post<Record<string, string>>('/items/local-names/', { names: [name] }))[name] ?? '' } },
    { name: 'show_order', label: 'Show order', type: 'number', min: 0, help: 'Order on the sale screen (lowest first); empty = at the end' },
    { name: 'icon', label: 'Icon', type: 'icon', nameFrom: 'item_name', help: 'Pick an emoji or upload a small picture (shrunk to 160 px)' },
    { name: 'cost', label: 'Cost', type: 'decimal', required: true, min: 0, defaultValue: 0 },
    { name: 'tax_percent', label: 'Tax %', type: 'decimal', required: true, min: 0, max: 100, defaultValue: 0 },
    { name: 'dynamic_price', label: 'Dynamic price', type: 'switch', defaultValue: false, placeholder: 'Rate typed on the sale',
      help: 'Ticked: the price list rate may be 0, and the counter enters the rate on each sale' },
    { name: 'dynamic_sized', label: 'Dynamic sized', type: 'switch', defaultValue: false, placeholder: 'Decimal quantity on the sale',
      help: 'Ticked: the quantity on the sale may have decimals (e.g. 2.5); otherwise whole numbers only' },
    active,
  ],
  toolbar: (reload) => <FillLocalNames reload={reload} />,
}

/** Fill the local name of every item that has none (existing names are kept). */
function FillLocalNames({ reload }: { reload: () => void }) {
  const { rights } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  if (!rights('/catalog').can_edit) return null
  return (
    <Button variant="secondary" icon={<Wand2 size={16} />} loading={busy} title="Fill the local (Arabic) name of items that have none"
      onClick={async () => {
        setBusy(true)
        try {
          const r = await http.post<{ updated: Row[] }>('/items/fill-local-names/')
          toast.success(r.updated.length ? `Local name filled for ${r.updated.length} items` : 'Every item already has a local name')
          reload()
        } catch (e) { toast.error('Could not fill local names', (e as ApiError).message) } finally { setBusy(false) }
      }}>Auto local names</Button>
  )
}

export const serviceTypesConfig: ResourceConfig = {
  title: 'Service types', singular: 'Service type', subtitle: 'Wash, iron, dry-clean… with surcharge or discount',
  endpoint: 'service-types', idKey: 'service_type_id', screen: '/catalog', scope: 'tenant', label: (r) => r.service_type_name,
  defaultOrdering: 'show_order',
  columns: [
    { key: 'show_order', header: 'Order', align: 'right', sortKey: 'show_order' },
    { key: 'service_type_name', header: 'Service', primary: true, sortKey: 'service_type_name', render: (r) => title(r.service_type_name, r.service_local_name) },
    { key: 'extra_percent', header: 'Extra %', align: 'right', render: (r) => `+${num(r.extra_percent, 2)}%` },
    { key: 'reduction_percent', header: 'Reduction %', align: 'right', render: (r) => `−${num(r.reduction_percent, 2)}%` },
    activeCol,
  ],
  fields: [
    { name: 'service_type_name', label: 'Service name', required: true, maxLength: 100 },
    { name: 'service_local_name', label: 'Local name' },
    { name: 'show_order', label: 'Show order', type: 'number', min: 0, help: 'Order of the services on the sale and price screens (lowest first); empty = at the end' },
    { name: 'extra_percent', label: 'Extra charge %', type: 'decimal', min: 0, max: 100, required: true, defaultValue: 0, help: 'Added on top of the item rate' },
    { name: 'reduction_percent', label: 'Reduction %', type: 'decimal', min: 0, max: 100, required: true, defaultValue: 0, help: 'Discount on the item rate' },
    active,
  ],
}

/* ------------------------------------------------------------------ fleet */
export const driversConfig: ResourceConfig = {
  title: 'Drivers', singular: 'Driver', endpoint: 'drivers', idKey: 'driver_id', screen: '/drivers', scope: 'branch',
  label: (r) => r.driver_name,
  columns: [
    { key: 'driver_name', header: 'Driver', primary: true, render: (r) => title(r.driver_name, r.driver_email) },
    { key: 'driver_mob', header: 'Mobile', render: (r) => <span className="mono">{r.driver_mob}</span> },
    { key: 'inst_name', header: 'Branch' },
    activeCol,
  ],
  fields: [
    { name: 'driver_name', label: 'Name', required: true },
    { name: 'driver_mob', label: 'Mobile', type: 'tel', required: true, pattern: MOBILE },
    { name: 'driver_email', label: 'Email', type: 'email' },
    { name: 'address', label: 'Address' },
    { name: 'details', label: 'Details', type: 'textarea' },
    active,
  ],
}

export const vehiclesConfig: ResourceConfig = {
  title: 'Vehicles', singular: 'Vehicle', endpoint: 'vehicles', idKey: 'vehicle_id', screen: '/vehicles', scope: 'branch',
  label: (r) => r.vehicle_no,
  columns: [
    { key: 'vehicle_name', header: 'Vehicle', primary: true, render: (r) => title(r.vehicle_name, r.model_no) },
    { key: 'vehicle_no', header: 'Reg. no.', render: (r) => <span className="badge b-slate plain mono">{r.vehicle_no}</span> },
    { key: 'reg_renewal', header: 'Reg. renewal', render: (r) => date(r.reg_renewal) },
    { key: 'insur_expiry', header: 'Insurance expiry', render: (r) => date(r.insur_expiry) },
    { key: 'inst_name', header: 'Branch', hideOnMobile: true },
    activeCol,
  ],
  fields: [
    { name: 'vehicle_name', label: 'Vehicle name', required: true },
    { name: 'vehicle_no', label: 'Registration no.', required: true, uppercase: true },
    { name: 'model_no', label: 'Model' },
    { name: 'reg_renewal', label: 'Registration renewal', type: 'date' },
    { name: 'insur_expiry', label: 'Insurance expiry', type: 'date' },
    { name: 'rfid', label: 'RFID' },
    { name: 'rfcode', label: 'RF code' },
    active,
  ],
}

/* ------------------------------------------------------------------ inventory */
export const materialsConfig: ResourceConfig = {
  title: 'Materials', singular: 'Material', subtitle: 'Detergents and consumables', endpoint: 'materials',
  idKey: 'material_id', screen: '/inventory', scope: 'tenant', label: (r) => r.material_name,
  columns: [
    { key: 'material_name', header: 'Material', primary: true, render: (r) => title(r.material_name, r.local_name) },
    activeCol,
  ],
  fields: [
    { name: 'material_name', label: 'Material name', required: true },
    { name: 'local_name', label: 'Local name' },
    active,
  ],
}

export const unitsConfig: ResourceConfig = {
  title: 'Units', singular: 'Unit', endpoint: 'units', idKey: 'unit_id', screen: '/inventory', scope: 'global', label: (r) => r.unit_name,
  columns: [{ key: 'unit_name', header: 'Unit', primary: true }, activeCol],
  fields: [{ name: 'unit_name', label: 'Unit name', required: true }, active],
}

export const suppliersConfig: ResourceConfig = {
  title: 'Suppliers', singular: 'Supplier', subtitle: 'Vendors of materials', endpoint: 'suppliers', idKey: 'supplier_id',
  screen: '/suppliers', scope: 'tenant', label: (r) => r.supplier_name, defaultOrdering: 'supplier_name',
  columns: [
    { key: 'supplier_name', header: 'Supplier', primary: true, sortKey: 'supplier_name', render: (r) => title(r.supplier_name, r.contact_person) },
    { key: 'mobile', header: 'Mobile' },
    { key: 'email', header: 'Email', hideOnMobile: true },
    { key: 'tax_no', header: 'Tax no.', hideOnMobile: true },
    activeCol,
  ],
  fields: [
    { name: 'supplier_name', label: 'Supplier name', required: true },
    { name: 'contact_person', label: 'Contact person' },
    { name: 'mobile', label: 'Mobile', type: 'tel', pattern: MOBILE },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'tax_no', label: 'Tax no.' },
    { name: 'address', label: 'Address', type: 'textarea' },
    active,
  ],
}

export const stockConfig: ResourceConfig = {
  title: 'Stock on hand', singular: 'Stock', endpoint: 'stock', idKey: 'stock_id', screen: '/inventory',
  canCreate: false, canEdit: false, canDelete: false, label: (r) => r.material_name,
  columns: [
    { key: 'material_name', header: 'Material', primary: true, render: (r) => title(r.material_name, `Batch ${r.batch_no}`) },
    { key: 'inst_name', header: 'Branch' },
    { key: 'quantity', header: 'Received', align: 'right', render: (r) => `${num(r.quantity, 3)} ${r.unit_name ?? ''}` },
    { key: 'distributed', header: 'Distributed', align: 'right', render: (r) => num(r.distributed, 3) },
    { key: 'balance', header: 'Balance', align: 'right', sortKey: 'balance', render: (r) => (
      <span className={`badge ${Number(r.balance) <= 5 ? 'b-red' : 'b-green'} plain mono`}>{num(r.balance, 3)}</span>) },
  ],
  fields: [],
}

export const stockTxnConfig: ResourceConfig = {
  title: 'Stock ledger', singular: 'Transaction', endpoint: 'stock-transactions', idKey: 'stock_txn_id', screen: '/inventory',
  canCreate: false, canEdit: false, canDelete: false,
  filters: [{ name: 'txn_type', label: 'Types', options: [{ value: 'IN', label: 'IN' }, { value: 'OUT', label: 'OUT' }] }],
  columns: [
    { key: 'created_at', header: 'When', render: (r) => dateTime(r.created_at) },
    { key: 'material_name', header: 'Material', primary: true },
    { key: 'txn_type', header: 'Type', render: (r) => <Badge value={r.txn_type} /> },
    { key: 'quantity', header: 'Qty', align: 'right', render: (r) => num(r.quantity, 3) },
    { key: 'reference_type', header: 'Reference', render: (r) => `${r.reference_type} #${r.reference_id}` },
  ],
  fields: [],
}

/* ------------------------------------------------------------------ accounts */
/**
 * Expense / payment / receipt entries. Every entry shows a Voucher no and a Receipt no: one is the system number
 * (`sysField`), the other is typed by the user (`manualField`: the supplier's bill no, or the payer's voucher no).
 * Rights come from the entries sub-screens under Accounts (e.g. /accounts/expenses).
 */
const cashBook = (endpoint: string, singular: string, idKey: string, sysField: string, manualField: string, dateField: string,
  head: string, headLookup: string, headDesc: string, narration: string, screen: string): ResourceConfig => {
  const voucherField = sysField === 'voucher_no' ? sysField : manualField
  const receiptField = sysField === 'receipt_no' ? sysField : manualField
  const manualLabel = manualField === 'receipt_no' ? 'Receipt no' : 'Voucher no'
  return {
    title: `${singular} entries`, singular: `${singular} entry`, endpoint, idKey, screen, scope: 'branch', defaultOrdering: `-${idKey}`,
    label: (r) => r[sysField], searchPlaceholder: 'Search voucher, receipt no, narration…',
    filters: [{ name: head, label: 'Heads', lookup: headLookup }, { name: 'tran_type', label: 'Modes', options: TRAN_TYPES }],
    columns: [
      { key: voucherField, header: 'Voucher no', primary: true, render: (r) => title(r[voucherField] || '—', date(r[dateField])) },
      { key: receiptField, header: 'Receipt no', render: (r) => <span className="mono">{r[receiptField] || '—'}</span> },
      { key: headDesc, header: 'Head' },
      { key: narration, header: 'Narration', hideOnMobile: true },
      { key: 'tran_type', header: 'Mode', render: (r) => <Badge value={r.tran_type} plain /> },
      { key: 'amount', header: 'Amount', align: 'right', sortKey: 'amount', render: (r) => <b className="mono">{money(r.amount)}</b> },
      { key: 'inst_name', header: 'Branch', hideOnMobile: true },
      activeCol,
    ],
    fields: [
      { name: head, label: 'Account head', type: 'select', lookup: headLookup, required: true },
      { name: dateField, label: 'Date', type: 'date', required: true, defaultValue: new Date().toLocaleDateString('en-CA') },
      { name: manualField, label: manualLabel, help: `${sysField === 'voucher_no' ? 'Voucher' : 'Receipt'} no is numbered automatically` },
      { name: 'amount', label: 'Amount', type: 'decimal', required: true, min: 0.01 },
      { name: 'tran_type', label: 'Payment mode', type: 'select', options: TRAN_TYPES, required: true, defaultValue: 'CASH' },
      { name: 'tran_reference', label: 'Reference' },
      { name: narration, label: 'Narration', type: 'textarea' },
      active,
    ],
  }
}
export const expensesConfig = cashBook('expenses', 'Expense', 'expense_id', 'voucher_no', 'receipt_no', 'expense_date', 'expense_head_id', 'expense-heads', 'expense_head_desc', 'expense_narration', '/accounts/expenses')
export const dailyPaymentsConfig = cashBook('daily-payments', 'Payment', 'payment_id', 'voucher_no', 'receipt_no', 'payment_date', 'payment_head_id', 'payment-heads', 'payment_head_desc', 'payment_narration', '/accounts/payments')
export const dailyReceiptsConfig = cashBook('daily-receipts', 'Receipt', 'rec_id', 'receipt_no', 'voucher_no', 'receipt_date', 'receipt_head_id', 'receipt-heads', 'receipt_head_desc', 'receipt_narration', '/accounts/receipts')

export const supplierPaymentsConfig: ResourceConfig = {
  title: 'Supplier payments', singular: 'Supplier payment', endpoint: 'supplier-payments', idKey: 'payment_id',
  screen: '/suppliers', scope: 'branch', canEdit: false, canDelete: false, label: (r) => r.voucher_no,
  filters: [{ name: 'supplier_id', label: 'Suppliers', lookup: 'suppliers' }],
  columns: [
    { key: 'voucher_no', header: 'Voucher', primary: true, render: (r) => title(r.voucher_no, date(r.payment_date)) },
    { key: 'supplier_name', header: 'Supplier' },
    { key: 'purchase_id', header: 'Purchase', render: (r) => (r.purchase_id ? title(`#${r.purchase_id}`, r.supplier_reference_no ? `Inv ${r.supplier_reference_no}` : undefined) : 'On account') },
    { key: 'tran_type', header: 'Mode', render: (r) => <Badge value={r.tran_type} plain /> },
    { key: 'amount', header: 'Amount', align: 'right', render: (r) => <b className="mono">{money(r.amount)}</b> },
  ],
  fields: [
    { name: 'supplier_id', label: 'Supplier', type: 'select', lookup: 'suppliers', required: true },
    { name: 'purchase_id', label: 'Against purchase', type: 'select', lookup: 'open-purchases', help: 'Leave empty for an on-account payment; use Pay bills for several bills' },
    { name: 'payment_date', label: 'Date', type: 'date', required: true, defaultValue: new Date().toLocaleDateString('en-CA') },
    { name: 'amount', label: 'Amount', type: 'decimal', required: true, min: 0.01 },
    { name: 'tran_type', label: 'Payment mode', type: 'select', options: PAY_MODES, required: true, defaultValue: 'CASH' },
    { name: 'tran_reference', label: 'Reference' },
  ],
  toolbar: (reload) => <PayBillsButton reload={reload} />,
}

const headConfig = (endpoint: string, singular: string, idKey: string, code: string, desc: string, screen: string): ResourceConfig => ({
  title: `${singular}s`, singular, endpoint, idKey, screen, scope: 'global', label: (r) => r[code],
  subtitle: 'Shared chart of account heads',
  columns: [
    { key: code, header: 'Code', render: (r) => <span className="badge b-violet plain mono">{r[code]}</span> },
    { key: desc, header: 'Description', primary: true },
    activeCol,
  ],
  fields: [
    { name: code, label: 'Code', required: true, uppercase: true, maxLength: 20 },
    { name: desc, label: 'Description', required: true },
    active,
  ],
})
export const expenseHeadsConfig = headConfig('expense-heads', 'Expense head', 'expense_head_id', 'expense_code', 'expense_desc', '/expense-heads')
export const paymentHeadsConfig = headConfig('payment-heads', 'Payment head', 'payment_head_id', 'payment_code', 'payment_desc', '/payment-heads')
export const receiptHeadsConfig = headConfig('receipt-heads', 'Receipt head', 'receipt_head_id', 'receipt_code', 'receipt_desc', '/receipt-heads')

/* ------------------------------------------------------------------ administration */
export const tenantsConfig: ResourceConfig = {
  title: 'Tenants', singular: 'Tenant', subtitle: 'Laundry companies subscribed to the platform', endpoint: 'tenants',
  idKey: 'tenant_id', screen: '/tenants', label: (r) => r.tenant_name, defaultOrdering: 'tenant_id',
  columns: [
    { key: 'tenant_name', header: 'Tenant', primary: true, sortKey: 'tenant_name', render: (r) => title(r.tenant_name, r.legal_name) },
    { key: 'place', header: 'Place' },
    { key: 'settings', header: 'Prefix / currency', render: (r) => r.settings ? `${r.settings.order_prefix} · ${r.settings.currency}` : '—' },
    { key: 'branch_count', header: 'Branches', align: 'center' },
    { key: 'expiry_date', header: 'Expires', sortKey: 'expiry_date', render: (r) => date(r.expiry_date) },
    { key: 'subscription_amount', header: 'Subscription', align: 'right', render: (r) => money(r.subscription_amount) },
    activeCol,
  ],
  fields: [
    { name: 'tenant_name', label: 'Tenant name', required: true },
    { name: 'legal_name', label: 'Legal name' },
    { name: 'place', label: 'Place' },
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'tax_no', label: 'Tax no.' },
    { name: 'cr_no', label: 'CR no.' },
    { name: 'pobox', label: 'P.O. Box' },
    { name: 'subscription_amount', label: 'Subscription amount', type: 'decimal', min: 0, defaultValue: 0, required: true },
    { name: 'renew_date', label: 'Renew date', type: 'date' },
    { name: 'expiry_date', label: 'Expiry date', type: 'date' },
    { name: 'order_prefix', label: 'Order prefix', uppercase: true, maxLength: 6, createOnly: true, help: 'Used in order numbers, e.g. BF1-00001' },
    { name: 'currency', label: 'Currency', createOnly: true, defaultValue: 'QAR', uppercase: true, maxLength: 3 },
    { name: 'address', label: 'Address', type: 'textarea' },
    active,
  ],
  toPayload: (v, mode) => {
    const { order_prefix, currency, ...rest } = v
    return mode === 'create' ? { ...rest, settings: { order_prefix: order_prefix || undefined, currency: currency || 'QAR', time_zone: 'Asia/Qatar' } } : rest
  },
}

export const institutionsConfig: ResourceConfig = {
  title: 'Branches', singular: 'Branch', subtitle: 'Institutions / outlets of each tenant', endpoint: 'institutions',
  idKey: 'inst_id', screen: '/institutions', scope: 'tenant', label: (r) => r.inst_name,
  columns: [
    { key: 'inst_name', header: 'Branch', primary: true, sortKey: 'inst_name', render: (r) => title(r.inst_name, r.address) },
    { key: 'tenant_name', header: 'Tenant' },
    { key: 'contact_person', header: 'Contact', render: (r) => title(r.contact_person ?? '—', r.mobile) },
    { key: 'phone1', header: 'Phone', hideOnMobile: true },
    activeCol,
  ],
  fields: [
    { name: 'inst_name', label: 'Branch name', required: true },
    { name: 'contact_person', label: 'Contact person' },
    { name: 'mobile', label: 'Mobile', type: 'tel' },
    { name: 'phone1', label: 'Phone', type: 'tel' },
    { name: 'contact_number', label: 'Contact number', type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'tax_no', label: 'Tax no.' },
    { name: 'cr_no', label: 'CR no.' },
    { name: 'pobox', label: 'P.O. Box' },
    { name: 'latitude', label: 'Latitude', type: 'decimal', step: '0.0000001', min: -90, max: 90 },
    { name: 'longitude', label: 'Longitude', type: 'decimal', step: '0.0000001', min: -180, max: 180 },
    { name: 'address', label: 'Address', type: 'textarea' },
    active,
  ],
}

export const rolesConfig: ResourceConfig = {
  title: 'Roles', singular: 'Role', subtitle: 'Global roles – changes affect every tenant', endpoint: 'roles', idKey: 'role_id',
  screen: '/roles', scope: 'global', label: (r) => r.role_code,
  columns: [
    { key: 'role_code', header: 'Code', primary: true, render: (r) => <span className="badge b-violet plain">{r.role_code}</span> },
    { key: 'role_description', header: 'Description' },
    activeCol,
  ],
  fields: [
    { name: 'role_code', label: 'Role code', required: true, uppercase: true, readOnlyOnEdit: true },
    { name: 'role_description', label: 'Description', required: true },
    active,
  ],
}

export const auditConfig: ResourceConfig = {
  title: 'Audit log', singular: 'Audit entry', endpoint: 'audit-logs', idKey: 'audit_id', screen: '/admin',
  canCreate: false, canEdit: false, canDelete: false, defaultOrdering: '-audit_id', searchPlaceholder: 'Search entity, details, user…',
  filters: [{ name: 'action', label: 'Actions', options: ['CREATE', 'UPDATE', 'DELETE', 'STATUS', 'COLLECT', 'PAY', 'SAVE', 'LOGIN'].map((v) => ({ value: v, label: v })) }],
  columns: [
    { key: 'created_at', header: 'When', sortKey: 'created_at', render: (r) => dateTime(r.created_at) },
    { key: 'action', header: 'Action', render: (r) => <Badge value={r.action} /> },
    { key: 'entity_name', header: 'Entity', primary: true, render: (r) => title(r.entity_name, `#${r.entity_id}`) },
    { key: 'details', header: 'Details' },
    { key: 'username', header: 'User' },
  ],
  fields: [],
}

export const notificationsConfig: ResourceConfig = {
  title: 'Notifications', singular: 'Notification', endpoint: 'notification-logs', idKey: 'notification_id', screen: '/admin',
  canCreate: false, canEdit: false, canDelete: false,
  columns: [
    { key: 'created_at', header: 'When', render: (r) => dateTime(r.created_at) },
    { key: 'event_name', header: 'Event', primary: true, render: (r) => <Badge value={r.event_name} plain /> },
    { key: 'recipient', header: 'Recipient', render: (r) => <span className="mono">{r.recipient}</span> },
    { key: 'message', header: 'Message' },
    { key: 'channel', header: 'Channel' },
    { key: 'status', header: 'Status', render: (r) => <Badge value={r.status} /> },
  ],
  fields: [],
}

export const modulesConfig: ResourceConfig = {
  title: 'Modules', singular: 'Module', endpoint: 'modules', idKey: 'mod_id', screen: '/admin', scope: 'global', label: (r) => r.mod_name,
  columns: [{ key: 'mod_id', header: 'ID' }, { key: 'mod_name', header: 'Module', primary: true }, activeCol],
  fields: [{ name: 'mod_name', label: 'Module name', required: true }, active],
}

export const screensConfig: ResourceConfig = {
  title: 'Screens', singular: 'Screen', endpoint: 'screens', idKey: 'screen_id', screen: '/admin', scope: 'global', label: (r) => r.ui_path,
  filters: [{ name: 'mod_id', label: 'Modules', lookup: 'modules' }],
  columns: [
    { key: 'screen_name', header: 'Screen', primary: true },
    { key: 'ui_path', header: 'Path', render: (r) => <code>{r.ui_path}</code> },
    { key: 'mod_name', header: 'Module' },
    activeCol,
  ],
  fields: [
    { name: 'screen_name', label: 'Screen name', required: true },
    { name: 'ui_path', label: 'UI path', required: true, pattern: { value: /^\/[a-z0-9\-/]*$/, message: 'Must start with / (lowercase, dashes)' } },
    { name: 'mod_id', label: 'Module', type: 'select', lookup: 'modules', required: true },
    active,
  ],
}
