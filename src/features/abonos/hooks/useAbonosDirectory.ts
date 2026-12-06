import { useCallback } from 'react'
import { usePagedDirectory } from '../../../shared/hooks/usePagedDirectory'
import { filtrosIniciales } from '../../finanzas/types'
import { listarAbonos } from '../api/abonosApi'

const initial = { ...filtrosIniciales, estado: 'todos', clienteId: '' }
export function useAbonosDirectory(token: string) {
  const load = useCallback(
    (filters: typeof initial, signal: AbortSignal) => listarAbonos(token, filters, signal),
    [token],
  )
  const directory = usePagedDirectory(initial, load)
  return { ...directory, filtros: directory.filters, filtrar: directory.filter }
}
