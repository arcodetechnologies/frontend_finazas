import { useCallback } from 'react'
import { usePagedDirectory } from '../../../shared/hooks/usePagedDirectory'
import { listarTrabajos } from '../api/trabajosApi'

const initial = {
  search: '',
  estado: 'todos',
  tipoServicio: 'todos',
  clienteId: '',
  fechaDesde: '',
  fechaHasta: '',
  page: 1,
}
export function useTrabajosDirectory(token: string) {
  const load = useCallback(
    (filters: typeof initial, signal: AbortSignal) => listarTrabajos(token, { ...filters, signal }),
    [token],
  )
  const directory = usePagedDirectory(initial, load)
  return {
    ...directory.filters,
    result: directory.data,
    isLoading: directory.isLoading,
    error: directory.error,
    setPage: directory.setPage,
    refresh: directory.reload,
    revision: directory.revision,
    setSearch: (value: string) => directory.filter('search', value),
    setEstado: (value: string) => directory.filter('estado', value),
    setTipoServicio: (value: string) => directory.filter('tipoServicio', value),
    setClienteId: (value: string) => directory.filter('clienteId', value),
    setFechaDesde: (value: string) => directory.filter('fechaDesde', value),
    setFechaHasta: (value: string) => directory.filter('fechaHasta', value),
  }
}
export type TrabajosDirectoryState = ReturnType<typeof useTrabajosDirectory>
