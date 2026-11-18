import { useCallback } from 'react'
import { usePagedDirectory } from '../../../shared/hooks/usePagedDirectory'
import { filtrosIniciales, type FiltrosFinancieros } from '../../finanzas/types'
import { listarAbonos } from '../api/abonosApi'

const initial = { ...filtrosIniciales, estado: 'todos' }
export function useAbonosDirectory(token: string) {
  const load = useCallback(
    (filters: FiltrosFinancieros, signal: AbortSignal) => listarAbonos(token, filters, signal),
    [token],
  )
  const directory = usePagedDirectory(initial, load)
  return { ...directory, filtros: directory.filters, filtrar: directory.filter }
}
