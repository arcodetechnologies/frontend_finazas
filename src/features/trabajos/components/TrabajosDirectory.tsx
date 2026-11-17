import { Icon } from '../../../shared/ui/Icon'
import {
  claseEstadoTrabajo,
  formatearFecha,
  formatearHoras,
  formatearMoneda,
  tiposServicio,
} from '../types'
import type { Trabajo } from '../types'
import type { TrabajosDirectoryState } from '../hooks/useTrabajosDirectory'

export function TrabajosDirectory({
  directory,
  selectedId,
  onSelect,
  disabled,
  onNew,
  onEdit,
  onAnnul,
  isAdmin,
}: {
  directory: TrabajosDirectoryState
  selectedId?: string
  onSelect: (trabajo: Trabajo) => void
  disabled: boolean
  onNew: () => void
  onEdit: (trabajo: Trabajo) => void
  onAnnul: (trabajo: Trabajo) => void
  isAdmin: boolean
}) {
  const {
    result,
    isLoading,
    error,
    search,
    estado,
    tipoServicio,
    page,
    setPage,
    setSearch,
    setEstado,
    setTipoServicio,
    refresh,
  } = directory
  const items = result?.items ?? []
  const hasFilters = Boolean(search) || estado !== 'todos' || tipoServicio !== 'todos'

  return (
    <section className="trabajos-directory" aria-label="Directorio de trabajos">
      <div className="trabajos-toolbar">
        <div className="search-field">
          <Icon name="search" size={17} />
          <input
            aria-label="Buscar trabajos"
            type="search"
            placeholder="Código, cliente o descripción"
            maxLength={150}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="trabajos-filters">
          <select
            aria-label="Filtrar por estado del trabajo"
            value={estado}
            onChange={(event) => setEstado(event.target.value)}
          >
            <option value="todos">Todos los estados</option>
            <option value="Pendiente">Pendiente</option>
            <option value="Parcial">Parcial</option>
            <option value="Pagado">Pagado</option>
            <option value="Anulado">Anulado</option>
          </select>
          <select
            aria-label="Filtrar por tipo de servicio"
            value={tipoServicio}
            onChange={(event) => setTipoServicio(event.target.value)}
          >
            <option value="todos">Todos los servicios</option>
            {tiposServicio.map((tipo) => (
              <option key={tipo} value={tipo}>
                {tipo}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="button-primary trabajos-new"
          onClick={onNew}
          disabled={disabled}
        >
          + Nuevo trabajo
        </button>
      </div>
      <div className="trabajos-resumen" aria-live="polite">
        <span>
          {isLoading
            ? 'Actualizando trabajos…'
            : `${result?.totalCount ?? 0} ${result?.totalCount === 1 ? 'trabajo encontrado' : 'trabajos encontrados'}`}
        </span>
        <span className="trabajos-ganancias">
          <Icon name="chart" size={15} />
          <span>
            Abonado en este filtro
            <strong>
              {isLoading || error ? '—' : formatearMoneda(result?.gananciasDelPeriodo ?? 0)}
            </strong>
          </span>
        </span>
      </div>
      {error ? (
        <div className="trabajos-empty" role="alert">
          <p>{error}</p>
          <button className="button-secondary" onClick={() => refresh()}>
            Volver a intentar
          </button>
        </div>
      ) : isLoading ? (
        <div className="trabajos-empty" role="status">
          <Icon name="refresh" className="spinning" size={25} />
          <p>Cargando trabajos…</p>
        </div>
      ) : items.length ? (
        <>
          <div className="trabajos-table-wrap">
            <table className="trabajos-table">
              <caption className="sr-only">
                Directorio de trabajos. Selecciona un código para ver sus detalles.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Trabajo</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Fecha</th>
                  <th scope="col">Servicio</th>
                  <th scope="col">Horas</th>
                  <th scope="col">Total</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {items.map((trabajo) => (
                  <tr key={trabajo.id} className={selectedId === trabajo.id ? 'selected' : ''}>
                    <td>
                      <button
                        className="trabajo-code"
                        disabled={disabled}
                        aria-controls="trabajo-panel"
                        onClick={() => onSelect(trabajo)}
                        aria-label={`Ver ${trabajo.codigoTrabajo} ${trabajo.nombreCliente}`}
                      >
                        <span className="trabajo-mark">
                          <Icon name="briefcase" size={16} />
                        </span>
                        <span>{trabajo.codigoTrabajo} </span>
                      </button>
                    </td>
                    <td className="trabajo-cliente-cell">{trabajo.nombreCliente}</td>
                    <td>{formatearFecha(trabajo.fechaTrabajo)}</td>
                    <td>{trabajo.tipoServicio}</td>
                    <td>{formatearHoras(trabajo.cantidadHoras)}</td>
                    <td className="trabajo-total-cell">{formatearMoneda(trabajo.montoTotal)}</td>
                    <td>
                      <span className={claseEstadoTrabajo(trabajo.estado)}>{trabajo.estado}</span>
                    </td>
                    <td>
                      <div className="trabajo-row-actions">
                        {trabajo.estado !== 'Anulado' && (
                          <button
                            type="button"
                            disabled={disabled}
                            aria-label={`Editar ${trabajo.codigoTrabajo}`}
                            onClick={() => onEdit(trabajo)}
                          >
                            <Icon name="edit" size={17} />
                          </button>
                        )}
                        {isAdmin && trabajo.estado !== 'Anulado' && trabajo.montoAbonado === 0 && (
                          <button
                            type="button"
                            disabled={disabled}
                            aria-label={`Anular ${trabajo.codigoTrabajo}`}
                            onClick={() => onAnnul(trabajo)}
                          >
                            <Icon name="trash" size={17} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="trabajos-pagination">
            <span>
              Página {result?.page} de {Math.max(1, result?.totalPages ?? 1)}
            </span>
            <div>
              <button
                aria-label="Página anterior"
                className="pagination-button"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                ←
              </button>
              <button
                aria-label="Página siguiente"
                className="pagination-button"
                disabled={page >= (result?.totalPages ?? 1)}
                onClick={() => setPage((value) => value + 1)}
              >
                →
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="trabajos-empty">
          <span className="empty-icon">
            <Icon name="briefcase" size={28} />
          </span>
          <h2>{hasFilters ? 'No hay coincidencias' : 'Tu primer trabajo empieza aquí'}</h2>
          <p>
            {hasFilters
              ? 'Prueba otra búsqueda o cambia los filtros.'
              : 'Registra un servicio, sus horas y su tarifa para llevar el control.'}
          </p>
        </div>
      )}
    </section>
  )
}
