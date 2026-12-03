import { useEffect, useState } from 'react'
import { fetchLookup } from '../services/lookups.service'
import type { Option } from '../types'

export function useLookup(name: string | undefined, params: Record<string, string | number | undefined> = {}) {
  const [options, setOptions] = useState<Option[]>([])
  const [loading, setLoading] = useState(false)
  const key = JSON.stringify(params)
  useEffect(() => {
    if (!name) return
    let alive = true
    setLoading(true)
    fetchLookup(name, params)
      .then((o) => alive && setOptions(o))
      .catch(() => alive && setOptions([]))
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, key])
  return { options, loading }
}
