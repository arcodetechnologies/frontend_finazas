import { useCallback, useState } from 'react'
import { apiRequest } from '../../shared/api/httpClient'
import { formatearMoneda } from '../../shared/format/colones'
import { formatearFecha } from '../../shared/format/fechas'
import { useRemoteData } from '../../shared/hooks/useRemoteData'
import { Campo } from '../finanzas/components/CamposFinancieros'
import { isTrabajosPage, type Trabajo } from '../trabajos/types'

export const MAXIMO_SELECCIONADOS = 100

export function SeleccionTrabajos({
  token,
  seleccionados,
  onChange,
}: {
  token: string
  seleccionados: Trabajo[]
  onChange: (trabajos: Trabajo[]) => void
}) {
  const [search, setSearch] = useState('')
  const termino = search.trim()
  const buscar = useCallback(
    async (signal: AbortSignal) => {
      if (termino.length < 2) return []
      const params = new URLSearchParams({
        search: termino,
        excluirAnulados: 'true',
        page: '1',
        pageSize: '10',
      })
      const body = await apiRequest(`/trabajos?${params}`, {
        accessToken: token,
        signal,
      })
      if (!isTrabajosPage(body)) throw new Error('No se pudieron buscar trabajos.')
      return body.items
    },
    [token, termino],
  )
  const remote = useRemoteData(buscar, 250)
  const seleccionIds = new Set(seleccionados.map((trabajo) => trabajo.id))
  const limiteAlcanzado = seleccionados.length >= MAXIMO_SELECCIONADOS
  const resultados = remote.data ?? []

  function agregar(trabajo: Trabajo) {
    if (seleccionIds.has(trabajo.id) || limiteAlcanzado) return
    onChange([...seleccionados, trabajo])
  }

  function quitar(trabajo: Trabajo) {
    onChange(seleccionados.filter((item) => item.id !== trabajo.id))
  }

  return (
    <div className="seleccion-trabajos">
      <div className="seleccion-trabajos-buscador">
        <Campo name="buscarTrabajoEspecifico" label="Buscar trabajo para agregar">
          <input
            id="buscarTrabajoEspecifico"
            type="search"
            value={search}
            maxLength={150}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Código, cliente o descripción"
          />
        </Campo>
      </div>
      <p className="gestion-hint">
        Los trabajos que agregues se suman a los filtros anteriores. Si ya aparecen en el filtro, no
        se duplican en el reporte.
      </p>
      {termino.length > 0 && termino.length < 2 && (
        <p role="status">Escribe al menos 2 caracteres para buscar.</p>
      )}
      {termino.length >= 2 && remote.isLoading && <p role="status">Buscando trabajos…</p>}
      {termino.length >= 2 && remote.error && (
        <p role="alert">
          {remote.error}
          <button type="button" className="text-button" onClick={remote.reload}>
            Reintentar búsqueda
          </button>
        </p>
      )}
      {termino.length >= 2 && !remote.isLoading && !remote.error && (
        <ul className="seleccion-trabajos-resultados" aria-label="Resultados de la búsqueda">
          {resultados.map((trabajo) => {
            const agregado = seleccionIds.has(trabajo.id)
            return (
              <li key={trabajo.id}>
                <div className="seleccion-trabajos-datos">
                  <strong>
                    {trabajo.codigoTrabajo} · {trabajo.tipoServicio}
                  </strong>
                  <small>
                    {trabajo.nombreCliente} · {formatearFecha(trabajo.fechaTrabajo)}
                  </small>
                </div>
                <span>{formatearMoneda(trabajo.montoTotal)}</span>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={agregado || limiteAlcanzado}
                  aria-label={`Agregar ${trabajo.codigoTrabajo} al reporte`}
                  onClick={() => agregar(trabajo)}
                >
                  {agregado ? 'Agregado' : 'Agregar'}
                </button>
              </li>
            )
          })}
          {!resultados.length && <li className="gestion-empty">No se encontraron trabajos.</li>}
        </ul>
      )}
      {limiteAlcanzado && (
        <p role="status">
          Puedes agregar hasta {MAXIMO_SELECCIONADOS} trabajos específicos al reporte.
        </p>
      )}
      {seleccionados.length > 0 && (
        <div className="seleccion-trabajos-elegidos" aria-live="polite">
          <div className="seleccion-trabajos-elegidos-encabezado">
            <h3>Trabajos agregados</h3>
            <button type="button" className="text-button" onClick={() => onChange([])}>
              Quitar todos
            </button>
          </div>
          <ul>
            {seleccionados.map((trabajo) => (
              <li key={trabajo.id}>
                <span>
                  <strong>{trabajo.codigoTrabajo}</strong> · {trabajo.nombreCliente} ·{' '}
                  {formatearMoneda(trabajo.montoTotal)}
                </span>
                <button
                  type="button"
                  className="text-button"
                  aria-label={`Quitar ${trabajo.codigoTrabajo} del reporte`}
                  onClick={() => quitar(trabajo)}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
