import { ArrowDownCircle, ArrowUpCircle, BadgeDollarSign, HandCoins } from 'lucide-react'
import { dailyPaymentsConfig, dailyReceiptsConfig, expensesConfig, supplierPaymentsConfig } from '../config/resources'
import { TabbedPage } from './TabbedPage'

export default function AccountsPage() {
  return <TabbedPage title="Accounts" subtitle="Daily cash book – expenses, payments and other receipts" tabs={[
    { key: 'expenses', label: 'Expenses', icon: <ArrowUpCircle size={15} />, config: expensesConfig },
    { key: 'payments', label: 'Payments', icon: <BadgeDollarSign size={15} />, config: dailyPaymentsConfig },
    { key: 'receipts', label: 'Receipts', icon: <ArrowDownCircle size={15} />, config: dailyReceiptsConfig },
    { key: 'supplier', label: 'Supplier payments', icon: <HandCoins size={15} />, config: { ...supplierPaymentsConfig, screen: '/accounts' } },
  ]} />
}
