import { useCallback, useState } from 'react'
import { useRemoteData } from './useRemoteData'

interface Filters {
  page: number
  search: string
}
interface PageResult {
  page: number
  pageSize: number
  totalCount: number
}

/** Filtros, debounce, cancelación y ajuste de última página comunes a los directorios. */
export function usePagedDirectory<F extends Filters, P extends PageResult>(
  initial: F,
  loader: (filters: F, signal: AbortSignal) => Promise<P>,
) {
  const [filters, setFilters] = useState(initial)
  const load = useCallback(
    async (signal: AbortSignal) => {
      const data = await loader(filters, signal)
      const lastPage = Math.max(1, Math.ceil(data.totalCount / data.pageSize))
      if (!signal.aborted && filters.page > lastPage)
        setFilters((current) => (current === filters ? { ...current, page: lastPage } : current))
      return data
    },
    [loader, filters],
  )
  const remote = useRemoteData(load, filters.search ? 250 : 0)
  const filter = useCallback((key: keyof F, value: F[keyof F]) => {
    setFilters((current) => ({
      ...current,
      [key]: value,
      page: key === 'page' ? Math.max(1, Math.trunc(Number(value) || 1)) : 1,
    }))
  }, [])
  const setPage = useCallback((page: number) => {
    setFilters((current) => (current.page === page ? current : { ...current, page }))
  }, [])
  return { ...remote, filters, filter, setPage }
}
