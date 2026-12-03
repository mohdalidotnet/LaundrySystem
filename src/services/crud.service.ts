import type { Paginated, Row } from '../types'
import { http } from './api'

export type Query = Record<string, string | number | boolean | undefined | null>

const clean = (q: Query = {}) =>
  Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== ''))

/** Generic REST resource client for DRF ModelViewSets. */
export function resource<T = Row>(endpoint: string) {
  const base = `/${endpoint.replace(/^\/|\/$/g, '')}/`
  return {
    list: (query?: Query) => http.get<Paginated<T>>(base, { params: clean(query) }),
    all: (query?: Query) => http.get<Paginated<T>>(base, { params: clean({ page_size: 500, ...query }) }).then((p) => p.results),
    get: (id: number | string) => http.get<T>(`${base}${id}/`),
    create: (data: Partial<T> | Row) => http.post<T>(base, data),
    update: (id: number | string, data: Partial<T> | Row) => http.patch<T>(`${base}${id}/`, data),
    remove: (id: number | string) => http.delete(`${base}${id}/`),
    action: <R = T>(id: number | string | null, name: string, data?: unknown, method: 'post' | 'put' | 'get' = 'post') => {
      const url = id === null ? `${base}${name}/` : `${base}${id}/${name}/`
      if (method === 'get') return http.get<R>(url, { params: data as Query })
      return method === 'put' ? http.put<R>(url, data) : http.post<R>(url, data)
    },
  }
}
