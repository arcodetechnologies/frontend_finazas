import { useCallback, useState } from 'react'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
import { filtrosIniciales } from '../../finanzas/types'
import type { FiltrosFinancieros } from '../../finanzas/types'
import { listarAbonos } from '../api/abonosApi'

type FiltrosAbonos = FiltrosFinancieros & { estado: string }

/** Directorio de abonos con sus filtros propios (`anulado` en la API). */
export function useAbonosDirectory(token: string) {
  const [filtros, setFiltros] = useState<FiltrosAbonos>({ ...filtrosIniciales, estado: 'todos' })
  const load = useCallback(
    (signal: AbortSignal) =>
      listarAbonos(
        token,
        {
          search: filtros.search,
          estado: filtros.estado,
          fechaDesde: filtros.fechaDesde,
          fechaHasta: filtros.fechaHasta,
          page: filtros.page,
        },
        signal,
      ),
    [token, filtros],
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
