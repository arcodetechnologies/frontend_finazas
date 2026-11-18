import { Icon } from '../../../shared/ui/Icon'
import type { Cliente } from '../types'
import type { ClientesDirectoryState } from '../hooks/useClientesDirectory'

export function ClientesDirectory({
  directory,
  selectedId,
  onSelect,
  onEdit,
  onStatus,
  onDelete,
  isAdmin,
  disabled,
}: {
  directory: ClientesDirectoryState
  selectedId?: string
  onSelect: (cliente: Cliente) => void
  onEdit: (cliente: Cliente) => void
  onStatus: (cliente: Cliente) => void
  onDelete: (cliente: Cliente) => void
  isAdmin: boolean
  disabled: boolean
}) {
  const { result, isLoading, error, search, estado, page, setPage, setSearch, setEstado, refresh } =
    directory
  const items = result?.items ?? []
  return (
    <section className="clientes-directory" aria-label="Directorio de clientes">
      <div className="clientes-toolbar">
        <div className="search-field">
          <Icon name="search" size={17} />
          <input
            aria-label="Buscar clientes"
            type="search"
            placeholder="Nombre, teléfono o correo"
            maxLength={150}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
        </div>
        <select
          aria-label="Filtrar por estado"
          value={estado}
          onChange={(event) => {
            setEstado(event.target.value)
            setPage(1)
          }}
        >
          <option value="activos">Activos</option>
          <option value="inactivos">Inactivos</option>
          <option value="todos">Todos</option>
        </select>
      </div>
      <div className="directory-count" aria-live="polite">
        {isLoading
          ? 'Actualizando directorio…'
          : `${result?.totalCount ?? 0} ${result?.totalCount === 1 ? 'cliente encontrado' : 'clientes encontrados'}`}
      </div>
      {error ? (
        <div className="directory-empty" role="alert">
          <p>{error}</p>
          <button className="button-secondary" onClick={() => refresh()}>
            Volver a intentar
          </button>
        </div>
      ) : isLoading ? (
        <div className="directory-empty" role="status">
          <Icon name="refresh" className="spinning" size={25} />
          <p>Cargando clientes…</p>
        </div>
      ) : items.length ? (
        <>
          <p className="clientes-scroll-hint">
            Desliza la tabla para ver todas las columnas y acciones.
          </p>
          <div
            className="clients-table-wrap"
            role="region"
            aria-label="Tabla de clientes"
            tabIndex={0}
          >
            <table className="clients-table">
              <caption className="sr-only">
                Directorio de clientes. Selecciona un nombre para ver los detalles.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Cliente</th>
                  <th scope="col">Teléfono</th>
                  <th scope="col">Correo electrónico</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {items.map((cliente) => (
                  <tr key={cliente.id} className={selectedId === cliente.id ? 'selected' : ''}>
                    <td>
                      <div className="client-cell">
                        <span className="client-initial" aria-hidden="true">
                          {cliente.nombreCompleto.trim().charAt(0).toUpperCase()}
                        </span>
                        <div className="client-cell-details">
                          <button
                            className="client-name"
                            disabled={disabled}
                            aria-haspopup="dialog"
                            onClick={() => onSelect(cliente)}
                            aria-label={`Ver ${cliente.nombreCompleto}`}
                          >
                            {cliente.nombreCompleto}
                          </button>
                        </div>
                      </div>
                    </td>
                    <td className="phone-cell">{cliente.telefono}</td>
                    <td className="client-email">{cliente.correo || 'Sin registrar'}</td>
                    <td>
                      <span className={`client-status ${cliente.activo ? 'is-active' : ''}`}>
                        {cliente.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td>
                      <div className="client-row-actions">
                        <button
                          type="button"
                          className="client-action is-edit"
                          aria-label={`Editar a ${cliente.nombreCompleto}`}
                          aria-haspopup="dialog"
                          onClick={() => onEdit(cliente)}
                          disabled={disabled}
                        >
                          <Icon name="edit" size={16} /> Editar
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              className={`client-action${cliente.activo ? ' is-warning' : ''}`}
                              aria-label={`${cliente.activo ? 'Desactivar' : 'Activar'} a ${cliente.nombreCompleto}`}
                              aria-haspopup="dialog"
                              onClick={() => onStatus(cliente)}
                              disabled={disabled}
                            >
                              <Icon name="power" size={16} />{' '}
                              {cliente.activo ? 'Desactivar' : 'Activar'}
                            </button>
                            <button
                              type="button"
                              className="client-action is-danger"
                              aria-label={`Eliminar a ${cliente.nombreCompleto}`}
                              aria-haspopup="dialog"
                              onClick={() => onDelete(cliente)}
                              disabled={disabled}
                            >
                              <Icon name="trash" size={16} /> Eliminar
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="clients-pagination">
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
        <div className="directory-empty">
          <span className="empty-icon">
            <Icon name="users" size={28} />
          </span>
          <h2>
            {search || estado !== 'activos' ? 'No hay coincidencias' : 'Tu directorio empieza aquí'}
          </h2>
          <p>
            {search || estado !== 'activos'
              ? 'Prueba otra búsqueda o cambia el filtro.'
              : 'Agrega tu primer cliente para tener sus datos siempre a mano.'}
          </p>
        </div>
      )}
    </section>
  )
}
