import {
  BarChart3, Boxes, Building2, CalendarClock, ClipboardList, CreditCard, LayoutDashboard, type LucideIcon, Landmark,
  ListChecks, Receipt, ShieldCheck, Shirt, Tags, Truck, UserCog, Users, Wallet, Factory, Settings2, BadgeDollarSign,
  ArrowDownCircle, ArrowUpCircle, Car, IdCard, PackageCheck, UserCheck, HandCoins, Percent,
} from 'lucide-react'

/** Icon per admn_screen_path_settings.ui_path */
export const SCREEN_ICONS: Record<string, LucideIcon> = {
  '/dashboard': LayoutDashboard, '/customers': Users, '/bookings': CalendarClock, '/orders': ClipboardList,
  '/deliveries': Truck, '/vehicles': Car, '/drivers': IdCard, '/assign-drivers': UserCheck, '/pickups': PackageCheck, '/collections': CreditCard, '/customer-collections': HandCoins, '/driver-commissions': Percent, '/catalog': Shirt, '/prices': Tags, '/inventory': Boxes,
  '/suppliers': Factory, '/accounts': Wallet, '/reports': BarChart3, '/admin': Settings2, '/expense-heads': ArrowUpCircle,
  '/receipt-heads': ArrowDownCircle, '/payment-heads': BadgeDollarSign, '/tenants': Landmark, '/institutions': Building2,
  '/users': UserCog, '/roles': ShieldCheck, '/role-rights': ListChecks,
  '/accounts/expenses': ArrowUpCircle, '/accounts/payments': BadgeDollarSign, '/accounts/receipts': ArrowDownCircle,
}
export const iconFor = (path: string): LucideIcon => SCREEN_ICONS[path] ?? Receipt

/** Preferred screens for the mobile bottom bar (first 4 the user can view). */
export const BOTTOM_NAV = ['/dashboard', '/orders', '/bookings', '/customers', '/deliveries', '/collections', '/reports']
