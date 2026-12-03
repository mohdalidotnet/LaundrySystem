import type { MenuModule, Profile, Session } from '../types'
import { http } from './api'
import { tokenStore } from './tokenStore'

export const authService = {
  async login(username: string, password: string): Promise<Session> {
    const session = await http.post<Session>('/auth/login/', { username, password })
    tokenStore.set(session.access, session.refresh)
    return session
  },
  me: () => http.get<{ user: Profile; menu: MenuModule[] }>('/auth/me/'),
  updateProfile: (data: Partial<Profile>) => http.patch<Profile>('/auth/me/', data),
  changePassword: (current_password: string, new_password: string) =>
    http.post('/auth/change-password/', { current_password, new_password }),
  async logout() {
    const refresh = tokenStore.refresh
    try {
      if (refresh && tokenStore.access) await http.post('/auth/logout/', { refresh })
    } finally {
      tokenStore.clear()
    }
  },
}
