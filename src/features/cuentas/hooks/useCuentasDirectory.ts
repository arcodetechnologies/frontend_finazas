import { useCallback, useState } from 'react'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
import { filtrosIniciales } from '../../finanzas/types'
import type { FiltrosFinancieros } from '../../finanzas/types'
import { listarCuentas } from '../api/cuentasApi'

const PAGE_SIZE = 10

/** Adapta el listado plano de cuentas al contrato del directorio financiero. */
export function useCuentasDirectory(token: string) {
  const [filtros, setFiltros] = useState<FiltrosFinancieros>(filtrosIniciales)
  const load = useCallback(
    async (signal: AbortSignal) => {
      const cuentas = await listarCuentas(token, { signal })
      const search = filtros.search.trim().toLocaleLowerCase()
      const filtered = cuentas.filter((cuenta) => {
        const porEstado =
          !filtros.estado || (filtros.estado === 'Activa' ? cuenta.activa : !cuenta.activa)
        return porEstado && cuenta.nombreCuenta.toLocaleLowerCase().includes(search)
      })
      const start = (filtros.page - 1) * PAGE_SIZE
      return {
        items: filtered.slice(start, start + PAGE_SIZE),
        page: filtros.page,
        pageSize: PAGE_SIZE,
        totalCount: filtered.length,
        totalVigente: filtered
          .filter((cuenta) => cuenta.activa)
          .reduce((sum, cuenta) => sum + cuenta.saldoActual, 0),
      }
    },
    [token, filtros],
  )
  const remote = useRemoteData(load)

  function filtrar(key: keyof FiltrosFinancieros, value: string | number) {
    setFiltros((current) => ({
      ...current,
      [key]: value,
      page: key === 'page' ? Number(value) : 1,
    }))
  }

  return { ...remote, filtros, filtrar }
}
