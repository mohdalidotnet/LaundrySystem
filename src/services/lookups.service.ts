import type { Option } from '../types'
import { http } from './api'

const cache = new Map<string, Promise<Option[]>>()

/** GET /api/lookups/<name>/ – cached per name+params for the session. */
export function fetchLookup(name: string, params: Record<string, string | number | undefined> = {}): Promise<Option[]> {
  const key = `${name}?${JSON.stringify(params)}`
  if (!cache.has(key)) {
    const p = http.get<Option[]>(`/lookups/${name}/`, { params }).catch((e) => {
      cache.delete(key)
      throw e
    })
    cache.set(key, p)
  }
  return cache.get(key)!
}

export const invalidateLookups = (name?: string) => {
  for (const k of [...cache.keys()]) if (!name || k.startsWith(`${name}?`)) cache.delete(k)
}
