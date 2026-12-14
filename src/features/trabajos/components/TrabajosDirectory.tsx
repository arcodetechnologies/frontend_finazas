import { Paginacion } from '../../../shared/ui/Paginacion'
import { Icon } from '../../../shared/ui/Icon'
import { ListSkeleton } from '../../../shared/ui/ListSkeleton'
import {
  claseEstadoTrabajo,
  formatearCantidadTrabajo,
  materialesDeTrabajo,
  tiposServicio,
  puedeAnularTrabajo,
  puedeEliminarTrabajo,
} from '../types'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import type { Trabajo } from '../types'
import type { TrabajosDirectoryState } from '../hooks/useTrabajosDirectory'
import { ClienteSelect } from '../../finanzas/components/ClienteSelect'
import { Campo } from '../../finanzas/components/CamposFinancieros'

export function TrabajosDirectory({
  token,
  directory,
  selectedId,
  onSelect,
  disabled,
  onEdit,
  onAnnul,
  onDelete,
  isAdmin,
}: {
  token: string
  directory: TrabajosDirectoryState
  selectedId?: string
  onSelect: (trabajo: Trabajo) => void
  disabled: boolean
  onEdit: (trabajo: Trabajo) => void
  onAnnul: (trabajo: Trabajo) => void
  onDelete: (trabajo: Trabajo) => void
  isAdmin: boolean
}) {
  const {
    result,
    isLoading,
    error,
    search,
    estado,
    tipoServicio,
    clienteId,
    fechaDesde,
    fechaHasta,
    page,
    setPage,
    setSearch,
    setEstado,
    setTipoServicio,
    setClienteId,
    setFechaDesde,
    setFechaHasta,
    refresh,
  } = directory
  const items = result?.items ?? []
  const hasFilters =
    Boolean(search || clienteId || fechaDesde || fechaHasta) ||
    estado !== 'todos' ||
    tipoServicio !== 'todos'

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
      </div>
      <div className="trabajos-filtros-detalle">
        <ClienteSelect
          token={token}
          value={clienteId}
          onChange={setClienteId}
          idPrefix="filtro-trabajos-"
          label="Filtrar por cliente"
          searchLabel="Buscar cliente para filtrar"
        />
        <Campo name="trabajos-desde" label="Desde">
          <input
            id="trabajos-desde"
            type="date"
            value={fechaDesde}
            max={fechaHasta || undefined}
            onChange={(event) => setFechaDesde(event.target.value)}
          />
        </Campo>
        <Campo name="trabajos-hasta" label="Hasta">
          <input
            id="trabajos-hasta"
            type="date"
            value={fechaHasta}
            min={fechaDesde || undefined}
            onChange={(event) => setFechaHasta(event.target.value)}
          />
        </Campo>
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
      ) : isLoading && !items.length ? (
        <ListSkeleton label="Cargando trabajos…" rows={6} columns={5} />
      ) : items.length ? (
        <>
          <p className="trabajos-scroll-hint">
            Desliza la tabla para ver todas las columnas y acciones.
          </p>
          <div
            className="trabajos-table-wrap"
            role="region"
            aria-label="Tabla de trabajos"
            aria-busy={isLoading}
            tabIndex={0}
          >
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
                  <th scope="col">Horas / viajes</th>
                  <th scope="col">Total</th>
                  <th scope="col">Saldo pendiente</th>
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
                        aria-haspopup="dialog"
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
                    <td>
                      {trabajo.tipoServicio}
                      {materialesDeTrabajo(trabajo).length > 0 && (
                        <small className="trabajo-cobro-label">
                          {materialesDeTrabajo(trabajo)
                            .map((m) => m.nombre)
                            .join(', ')}
                        </small>
                      )}
                      {trabajo.tipoServicio === 'Vagoneta' && (
                        <small className="trabajo-cobro-label">
                          {trabajo.modalidadCobro === 'Viaje' ? 'Por viaje' : 'Por hora'}
                        </small>
                      )}
                    </td>
                    <td>{formatearCantidadTrabajo(trabajo)}</td>
                    <td className="trabajo-total-cell">{formatearMoneda(trabajo.montoTotal)}</td>
                    <td className="trabajo-saldo-cell">
                      {trabajo.estado === 'Anulado' ? '—' : formatearMoneda(trabajo.saldoPendiente)}
                    </td>
                    <td>
                      <span className={claseEstadoTrabajo(trabajo.estado)}>{trabajo.estado}</span>
                    </td>
                    <td>
                      <div className="trabajo-row-actions">
                        {trabajo.estado !== 'Anulado' && (
                          <button
                            type="button"
                            disabled={disabled}
                            className="trabajo-button-edit"
                            aria-haspopup="dialog"
                            aria-label={`Editar ${trabajo.codigoTrabajo}`}
                            onClick={() => onEdit(trabajo)}
                          >
                            <Icon name="edit" size={16} /> Editar
                          </button>
                        )}
                        {isAdmin && puedeAnularTrabajo(trabajo) && (
                          <button
                            type="button"
                            disabled={disabled}
                            className="trabajo-button-warning"
                            aria-haspopup="dialog"
                            aria-label={`Anular ${trabajo.codigoTrabajo}`}
                            onClick={() => onAnnul(trabajo)}
                          >
                            <Icon name="power" size={16} /> Anular
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            className="trabajo-button-danger"
                            disabled={disabled || !puedeEliminarTrabajo(trabajo)}
                            aria-label={`Eliminar ${trabajo.codigoTrabajo}`}
                            aria-haspopup="dialog"
                            title={
                              puedeEliminarTrabajo(trabajo)
                                ? 'Eliminar trabajo sin abonos'
                                : 'Solo se pueden eliminar trabajos pendientes sin historial de abonos.'
                            }
                            onClick={() => onDelete(trabajo)}
                          >
                            <Icon name="trash" size={16} /> Eliminar
                          </button>
                        )}
                        {trabajo.estado === 'Anulado' && !isAdmin && (
                          <span className="trabajo-action-note">Solo consulta</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacion
            page={page}
            totalPages={result?.totalPages ?? 1}
            onChange={setPage}
            disabled={isLoading}
          />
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
