import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import type { ApiError } from '../types'
import { tokenStore } from './tokenStore'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = tokenStore.access
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

/* ---------------------------------------------------------------- refresh on 401 (single flight) */
let refreshing: Promise<string | null> | null = null
let onSessionExpired: () => void = () => {}
export const setSessionExpiredHandler = (fn: () => void) => { onSessionExpired = fn }

async function refreshAccessToken(): Promise<string | null> {
  const refresh = tokenStore.refresh
  if (!refresh) return null
  try {
    const { data } = await axios.post(`${api.defaults.baseURL}/auth/refresh/`, { refresh })
    tokenStore.set(data.access, data.refresh)
    return data.access as string
  } catch {
    return null
  }
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    const url = original?.url ?? ''
    if (error.response?.status === 401 && original && !original._retry && !url.includes('/auth/')) {
      original._retry = true
      refreshing ??= refreshAccessToken().finally(() => { setTimeout(() => { refreshing = null }, 0) })
      const token = await refreshing
      if (token) {
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      }
      tokenStore.clear()
      onSessionExpired()
    }
    // blob requests (PDFs, images) receive JSON errors as a Blob: decode them so the message is readable
    const data = error.response?.data
    if (data instanceof Blob && data.type.includes('json')) {
      try { (error.response as { data: unknown }).data = JSON.parse(await data.text()) } catch { /* keep as is */ }
    }
    return Promise.reject(normalizeError(error))
  },
)

/* ---------------------------------------------------------------- error normalisation */
function flatten(details: unknown, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  if (!details || typeof details !== 'object') return out
  for (const [k, v] of Object.entries(details as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (Array.isArray(v) && v.every((x) => typeof x === 'string')) out[key] = v.join(' ')
    else if (typeof v === 'string') out[key] = v
    else if (Array.isArray(v)) v.forEach((x, i) => Object.assign(out, flatten(x, `${key}.${i}`)))
    else Object.assign(out, flatten(v, key))
  }
  return out
}

export function normalizeError(error: unknown): ApiError {
  if (isApiError(error)) return error
  const e = error as AxiosError<any>
  if (!e.response) {
    return { status: 0, code: 'network', message: 'Cannot reach the server. Check your connection.', fieldErrors: {} }
  }
  const body = e.response.data
  const err = body?.error
  return {
    status: e.response.status,
    code: err?.code ?? 'error',
    message: err?.message ?? body?.detail ?? `Request failed (${e.response.status})`,
    fieldErrors: flatten(err?.details),
  }
}

export function isApiError(x: unknown): x is ApiError {
  return !!x && typeof x === 'object' && 'fieldErrors' in x && 'message' in x
}

export const http = {
  get: <T>(url: string, config?: AxiosRequestConfig) => api.get<T>(url, config).then((r) => r.data),
  post: <T>(url: string, body?: unknown) => api.post<T>(url, body).then((r) => r.data),
  put: <T>(url: string, body?: unknown) => api.put<T>(url, body).then((r) => r.data),
  patch: <T>(url: string, body?: unknown) => api.patch<T>(url, body).then((r) => r.data),
  delete: (url: string) => api.delete(url).then((r) => r.data),
}
