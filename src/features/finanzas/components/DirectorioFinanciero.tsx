import type { ReactNode } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import { ActionButton } from '../../../shared/ui/ActionButton'
import { Paginacion } from '../../../shared/ui/Paginacion'
import { formatearMoneda } from '../../../shared/format/colones'
import type { FiltrosFinancieros } from '../types'
export interface ColumnaFinanciera<T> {
  label: string
  value: (row: T) => ReactNode
  kind?: 'primary' | 'money' | 'date' | 'status'
}
export interface DirectorioFinancieroProps<T> {
  data: {
    items: T[]
    page: number
    pageSize: number
    totalCount: number
    totalVigente: number
  } | null
  isLoading: boolean
  error: string
  reload: () => void
  filtros: FiltrosFinancieros
  filtrar: (key: keyof FiltrosFinancieros, value: string | number) => void
}
export function DirectorioFinanciero<T extends { id: string }>({
  directory,
  columns,
  onSelect,
  selectedId,
  estados = [],
  categorias = [],
  filtrosExtra,
  resumen = 'Total vigente del filtro',
  onEdit,
  canEdit,
  acciones,
  disabled = false,
  ariaLabel = 'Listado de registros',
}: {
  directory: DirectorioFinancieroProps<T>
  columns: ColumnaFinanciera<T>[]
  onSelect?: (row: T) => void
  selectedId?: string
  estados?: (string | { value: string; label: string })[]
  categorias?: { value: string; label: string }[]
  filtrosExtra?: ReactNode
  resumen?: string | false
  onEdit?: (row: T) => void
  canEdit?: (row: T) => boolean
  acciones?: (row: T) => ReactNode
  disabled?: boolean
  ariaLabel?: string
}) {
  const { data, isLoading, error, reload, filtros, filtrar } = directory
  return (
    <section className="gestion-card gestion-directory" aria-label={ariaLabel}>
      <div className="gestion-toolbar">
        <div className="search-field">
          <Icon name="search" size={18} />
          <input
            type="search"
            placeholder="Buscar en el listado"
            aria-label="Buscar registros"
            maxLength={150}
            value={filtros.search}
            onChange={(e) => filtrar('search', e.target.value)}
          />
        </div>
        {estados.length > 0 && (
          <select
            aria-label="Filtrar por estado"
            value={filtros.estado}
            onChange={(e) => filtrar('estado', e.target.value)}
          >
            <option value="">Todos los estados</option>
            {estados.map((estado) =>
              typeof estado === 'string' ? (
                <option key={estado} value={estado}>
                  {estado}
                </option>
              ) : (
                <option key={estado.value} value={estado.value}>
                  {estado.label}
                </option>
              ),
            )}
          </select>
        )}
        {categorias.length > 0 && (
          <select
            aria-label="Filtrar por categoría"
            value={filtros.categoria}
            onChange={(e) => filtrar('categoria', e.target.value)}
          >
            <option value="">Todas las categorías</option>
            {categorias.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
        )}
        <label>
          Desde
          <input
            type="date"
            aria-label="Desde"
            value={filtros.fechaDesde}
            onChange={(e) => filtrar('fechaDesde', e.target.value)}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            aria-label="Hasta"
            value={filtros.fechaHasta}
            onChange={(e) => filtrar('fechaHasta', e.target.value)}
          />
        </label>
        {filtrosExtra}
        <button className="button-secondary" disabled={isLoading} onClick={reload}>
          Actualizar listado
        </button>
      </div>
      <div className="gestion-directory-overview">
        <p className="gestion-count" aria-live="polite">
          {isLoading
            ? 'Actualizando listado…'
            : `${data?.totalCount ?? 0} ${data?.totalCount === 1 ? 'registro encontrado' : 'registros encontrados'}`}
        </p>
        {resumen !== false && (
          <div className="gestion-summary">
            <Icon name="coins" size={20} />
            <div>
              {resumen}
              <strong>{isLoading || error ? '—' : formatearMoneda(data?.totalVigente ?? 0)}</strong>
              <small>Incluye todos los resultados del filtro.</small>
            </div>
          </div>
        )}
      </div>
      {isLoading ? (
        <p role="status">Cargando registros…</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button className="button-secondary" onClick={reload}>
            Reintentar listado
          </button>
        </div>
      ) : data?.items.length ? (
        <>
          <p className="gestion-scroll-hint">
            Desliza la tabla para ver todas las columnas y acciones.
          </p>
          <div
            className="gestion-table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Tabla de registros"
          >
            <table className="gestion-table">
              <caption className="sr-only">{ariaLabel}</caption>
              <thead>
                <tr>
                  {columns.map((x) => (
                    <th
                      scope="col"
                      className={x.kind ? `gestion-cell-${x.kind}` : undefined}
                      key={x.label}
                    >
                      {x.label}
                    </th>
                  ))}
                  {(onSelect || onEdit || acciones) && (
                    <th scope="col" className="gestion-cell-actions">
                      Acciones
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.id} className={row.id === selectedId ? 'is-selected' : ''}>
                    {columns.map((x) => (
                      <td className={x.kind ? `gestion-cell-${x.kind}` : undefined} key={x.label}>
                        {x.kind === 'status' ? (
                          <span
                            className={`gestion-badge state-${String(x.value(row)).toLowerCase()}`}
                          >
                            {x.value(row)}
                          </span>
                        ) : (
                          x.value(row)
                        )}
                      </td>
                    ))}
                    {(onSelect || onEdit || acciones) && (
                      <td className="gestion-cell-actions">
                        <div className="gestion-row-actions">
                          {onSelect && (
                            <ActionButton
                              icon="eye"
                              aria-label={`Ver detalle del registro ${row.id}`}
                              aria-haspopup="dialog"
                              disabled={disabled}
                              onClick={() => onSelect(row)}
                            >
                              Ver detalle
                            </ActionButton>
                          )}
                          {onEdit && (
                            <ActionButton
                              tone="edit"
                              icon="edit"
                              aria-label={`Editar registro ${row.id}`}
                              aria-haspopup="dialog"
                              disabled={disabled || (canEdit ? !canEdit(row) : false)}
                              title={
                                canEdit && !canEdit(row)
                                  ? 'Este registro conserva su historial y ya no se puede editar.'
                                  : undefined
                              }
                              onClick={() => onEdit(row)}
                            >
                              Editar
                            </ActionButton>
                          )}
                          {acciones?.(row)}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacion
            page={filtros.page}
            totalPages={Math.ceil(data.totalCount / data.pageSize)}
            onChange={(page) => filtrar('page', page)}
          />
        </>
      ) : (
        <p className="gestion-empty">No hay registros en este filtro.</p>
      )}
    </section>
  )
}
