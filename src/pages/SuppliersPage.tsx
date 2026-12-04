import { Factory, HandCoins } from 'lucide-react'
import { supplierPaymentsConfig, suppliersConfig } from '../config/resources'
import { TabbedPage } from './TabbedPage'

export default function SuppliersPage() {
  return <TabbedPage title="Suppliers" subtitle="Vendors and what you owe them" tabs={[
    { key: 'suppliers', label: 'Suppliers', icon: <Factory size={15} />, config: suppliersConfig },
    { key: 'payments', label: 'Payments', icon: <HandCoins size={15} />, config: supplierPaymentsConfig },
  ]} />
}
