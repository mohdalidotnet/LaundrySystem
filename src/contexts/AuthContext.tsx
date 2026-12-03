import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setSessionExpiredHandler } from '../services/api'
import { authService } from '../services/auth.service'
import { invalidateLookups } from '../services/lookups.service'
import { tokenStore } from '../services/tokenStore'
import type { MenuModule, Profile, ScreenRight } from '../types'

export interface Rights { can_view: boolean; can_add: boolean; can_edit: boolean; can_delete: boolean }
const NONE: Rights = { can_view: false, can_add: false, can_edit: false, can_delete: false }
const ALL: Rights = { can_view: true, can_add: true, can_edit: true, can_delete: true }

interface AuthState {
  user: Profile | null
  menu: MenuModule[]
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  reload: () => Promise<void>
  rights: (path: string) => Rights
  screens: ScreenRight[]
  isSuper: boolean
  /** user sees every branch of the tenant (super/tenant admin) */
  isTenantWide: boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null)
  const [menu, setMenu] = useState<MenuModule[]>([])
  const [loading, setLoading] = useState(true)

  const reset = useCallback(() => {
    setUser(null)
    setMenu([])
    invalidateLookups()
  }, [])

  const reload = useCallback(async () => {
    if (!tokenStore.access) { setLoading(false); return }
    try {
      const data = await authService.me()
      setUser(data.user)
      setMenu(data.menu)
    } catch {
      tokenStore.clear()
      reset()
    } finally {
      setLoading(false)
    }
  }, [reset])

  useEffect(() => {
    setSessionExpiredHandler(reset)
    void reload()
  }, [reload, reset])

  const login = useCallback(async (username: string, password: string) => {
    const session = await authService.login(username, password)
    invalidateLookups()
    setUser(session.user)
    setMenu(session.menu)
  }, [])

  const logout = useCallback(async () => {
    await authService.logout()
    reset()
  }, [reset])

  const screens = useMemo(() => menu.flatMap((m) => m.screens), [menu])
  const isSuper = user?.role_code === 'SUPER_ADMIN'
  const rights = useCallback((path: string): Rights => {
    if (isSuper) return ALL
    const s = screens.find((x) => x.ui_path === path)
    return s ? { can_view: s.can_view, can_add: s.can_add, can_edit: s.can_edit, can_delete: s.can_delete } : NONE
  }, [screens, isSuper])

  const value: AuthState = {
    user, menu, loading, login, logout, reload, rights, screens, isSuper,
    isTenantWide: !!user && ['SUPER_ADMIN', 'TENANT_ADMIN'].includes(user.role_code),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
