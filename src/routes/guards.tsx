import { ShieldAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { EmptyState, Loader } from '../components/ui/Misc'
import { useAuth } from '../contexts/AuthContext'

/** Requires a logged-in user. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loader label="Restoring your session…" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

/** Requires can_view on the given admn_screen_path_settings.ui_path. */
export function RequireScreen({ path, children }: { path: string; children: ReactNode }) {
  const { rights } = useAuth()
  if (!rights(path).can_view) {
    return <div className="card"><EmptyState icon={<ShieldAlert size={24} />} title="Access denied" message="Your role does not have access to this screen. Ask an administrator to grant it under Role screen rights." /></div>
  }
  return <>{children}</>
}

export function HomeRedirect() {
  const { menu } = useAuth()
  const first = menu[0]?.screens[0]?.ui_path
  const hasDashboard = menu.some((m) => m.screens.some((s) => s.ui_path === '/dashboard'))
  return <Navigate to={hasDashboard ? '/dashboard' : first ?? '/profile'} replace />
}
