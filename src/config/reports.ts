import { CalendarCheck, ClipboardList, FileBarChart, HandCoins, ListChecks, ShoppingCart, type LucideIcon } from 'lucide-react'

/** PDF reports served by GET /api/reports/<code>/pdf/ (guarded by the /reports screen right). */
export interface ReportLink { code: string; title: string; icon: LucideIcon }

export const PDF_REPORTS: ReportLink[] = [
  { code: 'summary', title: 'Daily summary', icon: FileBarChart },
  { code: 'collections', title: 'Collection report', icon: HandCoins },
  { code: 'purchases', title: 'Purchase report', icon: ShoppingCart },
  { code: 'orders', title: 'Orders report', icon: ClipboardList },
  { code: 'bookings', title: 'Bookings report', icon: CalendarCheck },
  { code: 'order-status', title: 'Order status', icon: ListChecks },
]
