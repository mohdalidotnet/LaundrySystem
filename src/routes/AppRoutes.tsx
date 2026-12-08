import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { Route, Routes, useParams } from 'react-router-dom'
import { Loader } from '../components/ui/Misc'
import { AppLayout } from '../layouts/AppLayout'
import LoginPage from '../pages/LoginPage'
import { HomeRedirect, RequireAuth, RequireScreen } from './guards'

const page = (f: () => Promise<{ default: ComponentType }>) => lazy(f)
const named = <K extends string>(f: () => Promise<Record<K, ComponentType>>, key: K) => lazy(() => f().then((m) => ({ default: m[key] })))
const simple = () => import('../pages/SimplePages')
const fleet = () => import('../pages/FleetPages')
const counter = () => import('../pages/CounterPages')

/** ui_path (admn_screen_path_settings) → page. The menu itself comes from the API, so only screens the role can view are shown. */
const SCREENS: Record<string, LazyExoticComponent<ComponentType>> = {
  '/dashboard': page(() => import('../pages/DashboardPage')),
  '/customers': page(() => import('../pages/CustomersPage')),
  '/bookings': page(() => import('../pages/BookingsPage')),
  '/orders': page(() => import('../pages/OrdersPage')),
  '/deliveries': page(() => import('../pages/DeliveriesPage')),
  '/pickups': named(fleet, 'PickupsPage'),
  '/vehicles': named(fleet, 'VehiclesPage'),
  '/drivers': named(fleet, 'DriversPage'),
  '/assign-drivers': named(fleet, 'AssignDriversPage'),
  '/collections': page(() => import('../pages/CollectionsPage')),
  '/customer-collections': named(counter, 'CustomerCollectionPage'),
  '/driver-commissions': named(counter, 'DriverCommissionsPage'),
  '/catalog': page(() => import('../pages/CatalogPage')),
  '/prices': page(() => import('../pages/PricesPage')),
  '/inventory': page(() => import('../pages/InventoryPage')),
  '/suppliers': page(() => import('../pages/SuppliersPage')),
  '/accounts': page(() => import('../pages/AccountsPage')),
  '/reports': page(() => import('../pages/ReportsPage')),
  '/admin': page(() => import('../pages/AdminPage')),
  '/expense-heads': named(simple, 'ExpenseHeadsPage'),
  '/payment-heads': named(simple, 'PaymentHeadsPage'),
  '/receipt-heads': named(simple, 'ReceiptHeadsPage'),
  '/accounts/expenses': named(simple, 'ExpenseEntriesPage'),
  '/accounts/payments': named(simple, 'PaymentEntriesPage'),
  '/accounts/receipts': named(simple, 'ReceiptEntriesPage'),
  '/tenants': named(simple, 'TenantsPage'),
  '/institutions': named(simple, 'InstitutionsPage'),
  '/users': page(() => import('../pages/UsersPage')),
  '/roles': named(simple, 'RolesPage'),
  '/role-rights': page(() => import('../pages/RoleRightsPage')),
}
const OrderBuilder = page(() => import('../pages/OrderBuilderPage'))
const OrderDetail = page(() => import('../pages/OrderDetailPage'))
const ReportViewer = page(() => import('../pages/ReportViewerPage'))
const Profile = page(() => import('../pages/ProfilePage'))
const NotFound = page(() => import('../pages/NotFoundPage'))

const guarded = (path: string, Comp: ComponentType) => <RequireScreen path={path}><Comp /></RequireScreen>

/** Each PDF report is its own Analytics sub-screen (/reports/<code>) in Role screen rights. */
function ReportRoute() {
  const { code = '' } = useParams()
  return guarded(`/reports/${code}`, ReportViewer)
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<Loader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<HomeRedirect />} />
          {Object.entries(SCREENS).map(([path, Comp]) => <Route key={path} path={path.slice(1)} element={guarded(path, Comp)} />)}
          <Route path="orders/new" element={guarded('/orders', OrderBuilder)} />
          <Route path="orders/:id" element={guarded('/orders', OrderDetail)} />
          <Route path="orders/:id/edit" element={guarded('/orders', OrderBuilder)} />
          <Route path="reports/:code" element={<ReportRoute />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
