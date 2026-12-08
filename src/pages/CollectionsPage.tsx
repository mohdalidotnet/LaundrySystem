import { Printer } from 'lucide-react'
import { useState } from 'react'
import { CrudPage } from '../components/crud/CrudPage'
import { ReceiptModal } from '../components/ReceiptModal'
import { Button } from '../components/ui/Button'
import type { ResourceConfig } from '../components/crud/types'
import type { Row } from '../types'
import { Badge } from '../components/ui/Badge'
import { dateTime, money } from '../utils/format'

const TRAN = ['CASH', 'CARD', 'FARWAN', 'CHEQUE'].map((v) => ({ value: v, label: v }))

export const collectionsConfig: ResourceConfig = {
  title: 'Collections', singular: 'Payment', subtitle: 'Payments received against orders (collect from the order screen)',
  endpoint: 'collections', idKey: 'collection_id', screen: '/collections', canCreate: false, canEdit: false,
  deleteLabel: 'Void', defaultOrdering: '-collection_id', label: (r) => r.receipt_no, searchPlaceholder: 'Receipt, order no, customer…',
  filters: [{ name: 'tran_type', label: 'Modes', options: TRAN }],
  columns: [
    { key: 'receipt_no', header: 'Receipt', primary: true, sortKey: 'collection_id', render: (r) => <div><div className="cell-title">{r.receipt_no}</div><div className="cell-sub">{dateTime(r.collected_date)}</div></div> },
    { key: 'order_no', header: 'Order' },
    { key: 'customer_name', header: 'Customer' },
    { key: 'tran_type', header: 'Mode', render: (r) => <Badge value={r.tran_type} plain /> },
    { key: 'tran_ref', header: 'Reference', hideOnMobile: true },
    { key: 'discount_amount', header: 'Discount', align: 'right', render: (r) => (Number(r.discount_amount) > 0 ? <span className="mono">{money(r.discount_amount)}</span> : '—') },
    { key: 'collected_amount', header: 'Amount', align: 'right', sortKey: 'collected_amount', render: (r) => <b className="mono">{money(r.collected_amount)}</b> },
    { key: 'active', header: 'Status', render: (r) => <span className={`badge ${r.active ? 'b-green' : 'b-slate'}`}>{r.active ? 'Valid' : 'Void'}</span> },
  ],
  fields: [{ name: 'active', label: 'Active', type: 'switch' }],
}

/** Print button per payment: 80 mm thermal payment receipt. */
function ReceiptAction({ row }: { row: Row }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="sm" variant="ghost" iconOnly icon={<Printer size={15} />} title="Invoice receipt" aria-label={`Print receipt ${row.receipt_no}`} onClick={() => setOpen(true)} />
      {open && <ReceiptModal collectionId={Number(row.collection_id)} number={String(row.receipt_no)} onClose={() => setOpen(false)} />}
    </>
  )
}
collectionsConfig.rowActions = (row) => <ReceiptAction row={row} />

export default function CollectionsPage() {
  return <CrudPage config={collectionsConfig} />
}
