import { useCallback } from 'react'
import { usePagedDirectory } from '../../../shared/hooks/usePagedDirectory'
import { listarRegistros } from '../api/finanzasApi'
import { filtrosIniciales, type FiltrosFinancieros } from '../types'

export function useDirectorioFinanciero<T>(
  token: string,
  path: string,
  guard: (row: unknown) => row is T,
) {
  const load = useCallback(
    (filters: FiltrosFinancieros, signal: AbortSignal) =>
      listarRegistros(token, path, filters, guard, signal),
    [token, path, guard],
  )
  const directory = usePagedDirectory(filtrosIniciales, load)
  return { ...directory, filtros: directory.filters, filtrar: directory.filter }
}
