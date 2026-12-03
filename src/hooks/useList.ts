import { useCallback, useEffect, useRef, useState } from 'react'
import { resource, type Query } from '../services/crud.service'
import type { ApiError, Paginated, Row } from '../types'
import { useDebounce } from './useDebounce'

/** Server-side paginated list with search, filters and ordering. */
export function useList<T = Row>(endpoint: string, initial: { filters?: Query; ordering?: string; pageSize?: number } = {}) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initial.pageSize ?? 20)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Query>(initial.filters ?? {})
  const [ordering, setOrdering] = useState<string | undefined>(initial.ordering)
  const [data, setData] = useState<Paginated<T> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<ApiError | null>(null)
  const debounced = useDebounce(search)
  const seq = useRef(0)

  const load = useCallback(async () => {
    const id = ++seq.current
    setLoading(true)
    try {
      const raw = await resource<T>(endpoint).list({ page, page_size: pageSize, search: debounced, ordering, ...filters }) as Paginated<T> | T[]
      // a few small reference endpoints (modules, screens) are not paginated
      const res: Paginated<T> = Array.isArray(raw)
        ? { count: raw.length, page: 1, page_size: raw.length, total_pages: 1, next: null, previous: null, results: raw }
        : raw
      if (id === seq.current) { setData(res); setError(null) }
    } catch (e) {
      if (id === seq.current) setError(e as ApiError)
    } finally {
      if (id === seq.current) setLoading(false)
    }
  }, [endpoint, page, pageSize, debounced, ordering, filters])

  useEffect(() => { void load() }, [load])
  useEffect(() => { setPage(1) }, [debounced, filters, pageSize])

  const setFilter = (key: string, value: Query[string]) => setFilters((f) => ({ ...f, [key]: value }))
  const toggleOrdering = (key: string) => setOrdering((o) => (o === key ? `-${key}` : o === `-${key}` ? undefined : key))

  return { data, rows: data?.results ?? [], loading, error, page, setPage, pageSize, setPageSize, search, setSearch,
    filters, setFilter, setFilters, ordering, toggleOrdering, reload: load }
}
