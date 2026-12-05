import { ArrowDownCircle, ArrowUpCircle, BadgeDollarSign, HandCoins } from 'lucide-react'
import { dailyPaymentsConfig, dailyReceiptsConfig, expensesConfig, supplierPaymentsConfig } from '../config/resources'
import { useAuth } from '../contexts/AuthContext'
import { TabbedPage } from './TabbedPage'

/** Cash book overview. Each entries tab follows its own screen right (Expense/Payment/Receipt entries). */
export default function AccountsPage() {
  const { rights } = useAuth()
  const hide = (screen: string) => !rights(screen).can_view
  return <TabbedPage title="Accounts" subtitle="Daily cash book – expenses, payments and other receipts" tabs={[
    { key: 'expenses', label: 'Expenses', icon: <ArrowUpCircle size={15} />, config: expensesConfig, hidden: hide(expensesConfig.screen) },
    { key: 'payments', label: 'Payments', icon: <BadgeDollarSign size={15} />, config: dailyPaymentsConfig, hidden: hide(dailyPaymentsConfig.screen) },
    { key: 'receipts', label: 'Receipts', icon: <ArrowDownCircle size={15} />, config: dailyReceiptsConfig, hidden: hide(dailyReceiptsConfig.screen) },
    { key: 'supplier', label: 'Supplier payments', icon: <HandCoins size={15} />, config: { ...supplierPaymentsConfig, screen: '/accounts' } },
  ]} />
}
