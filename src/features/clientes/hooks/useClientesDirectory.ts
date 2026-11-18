import { useCallback } from 'react'
import { usePagedDirectory } from '../../../shared/hooks/usePagedDirectory'
import { listarClientes } from '../api/clientesApi'

const initial = { search: '', estado: 'activos', page: 1 }
export function useClientesDirectory(token: string) {
  const load = useCallback(
    (filters: typeof initial, signal: AbortSignal) => listarClientes(token, { ...filters, signal }),
    [token],
  )
  const directory = usePagedDirectory(initial, load)
  const { search, estado, page } = directory.filters
  return {
    search,
    estado,
    page,
    result: directory.data,
    isLoading: directory.isLoading,
    error: directory.error,
    setPage: directory.setPage,
    refresh: directory.reload,
    setSearch: (value: string) => directory.filter('search', value),
    setEstado: (value: string) => directory.filter('estado', value),
  }
}
export type ClientesDirectoryState = ReturnType<typeof useClientesDirectory>
