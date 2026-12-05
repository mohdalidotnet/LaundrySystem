import { ArrowDownCircle, ArrowUpCircle, BadgeDollarSign, BookOpen, BookUser, CalendarCheck, ClipboardList, FileBarChart, HandCoins, ListChecks, ShoppingCart, type LucideIcon } from 'lucide-react'

/** PDF reports served by GET /api/reports/<code>/pdf/ (each guarded by its Analytics sub-screen /reports/<code>). */
export interface ReportLink { code: string; title: string; icon: LucideIcon }

export const PDF_REPORTS: ReportLink[] = [
  { code: 'summary', title: 'Daily summary', icon: FileBarChart },
  { code: 'collections', title: 'Collection report', icon: HandCoins },
  { code: 'purchases', title: 'Purchase report', icon: ShoppingCart },
  { code: 'orders', title: 'Orders report', icon: ClipboardList },
  { code: 'bookings', title: 'Bookings report', icon: CalendarCheck },
  { code: 'order-status', title: 'Order status', icon: ListChecks },
  { code: 'expenses', title: 'Expense report', icon: ArrowUpCircle },
  { code: 'payments', title: 'Payment report', icon: BadgeDollarSign },
  { code: 'receipts', title: 'Receipt report', icon: ArrowDownCircle },
  { code: 'supplier-ledger', title: 'Supplier ledger', icon: BookOpen },
  { code: 'customer-ledger', title: 'Customer ledger', icon: BookUser },
]
