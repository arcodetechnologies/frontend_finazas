import { useCallback, useState } from 'react'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
import { listarRegistros } from '../api/finanzasApi'
import { filtrosIniciales } from '../types'
import type { FiltrosFinancieros } from '../types'
export function useDirectorioFinanciero<T>(
  token: string,
  path: string,
  guard: (row: unknown) => row is T,
) {
  const [filtros, setFiltros] = useState<FiltrosFinancieros>(filtrosIniciales)
  const load = useCallback(
    (signal: AbortSignal) => listarRegistros(token, path, filtros, guard, signal),
    [token, path, filtros, guard],
  )
  const remote = useRemoteData(load, filtros.search ? 250 : 0)
  function filtrar(key: keyof FiltrosFinancieros, value: string | number) {
    setFiltros((current) => ({
      ...current,
      [key]: value,
      page: key === 'page' ? Number(value) : 1,
    }))
  }
  return { ...remote, filtros, filtrar }
}
