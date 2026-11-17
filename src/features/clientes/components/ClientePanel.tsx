import { Icon } from '../../../shared/ui/Icon'
import { ClienteForm } from './ClienteForm'
import type { ClienteEditorState } from '../hooks/useClienteEditor'

export function ClientePanel({
  editor,
  isAdmin,
}: {
  editor: ClienteEditorState
  isAdmin: boolean
}) {
  const {
    mode,
    selected,
    formKey,
    handleSave,
    cancelEdit,
    startEdit,
    confirmStatus,
    isChangingStatus,
    statusError,
    setConfirmStatus,
    setStatusError,
    handleStatusChange,
  } = editor
  return (
    <aside id="cliente-panel" className="cliente-panel" aria-labelledby="cliente-panel-title">
      <div className="cliente-panel-heading">
        <span className="module-icon">
          <Icon name={mode === 'view' ? 'users' : 'edit'} size={21} />
        </span>
        <div>
          <h2 id="cliente-panel-title">
            {mode === 'create'
              ? 'Agregar cliente'
              : mode === 'edit'
                ? 'Editar cliente'
                : 'Datos del cliente'}
          </h2>
          <p>
            {mode === 'view'
              ? 'La información que necesitas, a mano.'
              : 'Guarda los datos de contacto.'}
          </p>
        </div>
      </div>
      {mode !== 'view' ? (
        <ClienteForm
          key={formKey}
          cliente={mode === 'edit' ? (selected ?? undefined) : undefined}
          onSave={handleSave}
          onCancel={selected ? cancelEdit : undefined}
        />
      ) : (
        selected && (
          <>
            <div className="cliente-detail-header">
              <h3>{selected.nombreCompleto}</h3>
              <span className={`client-status ${selected.activo ? 'is-active' : ''}`}>
                {selected.activo ? 'Activo' : 'Inactivo'}
              </span>
            </div>
            <dl className="cliente-details">
              <dt>Teléfono</dt>
              <dd>
                <a href={`tel:${selected.telefono}`}>{selected.telefono}</a>
              </dd>
              <dt>Correo electrónico</dt>
              <dd>
                {selected.correo ? (
                  <a href={`mailto:${selected.correo}`}>{selected.correo}</a>
                ) : (
                  'Sin registrar'
                )}
              </dd>
              <dt>Dirección</dt>
              <dd>{selected.direccion || 'Sin registrar'}</dd>
              <dt>Notas internas</dt>
              <dd>{selected.notas || 'Sin notas'}</dd>
            </dl>
            <button className="button-secondary edit-client-button" onClick={startEdit}>
              <Icon name="edit" size={16} />
              Editar cliente
            </button>
            {isAdmin && (
              <div className="client-status-action">
                {confirmStatus ? (
                  <div className="status-confirmation">
                    <p>
                      {selected.activo
                        ? '¿Desactivar este cliente? Sus datos y su historial se conservarán.'
                        : '¿Volver a activar este cliente?'}
                    </p>
                    <div>
                      <button
                        className="button-secondary"
                        disabled={isChangingStatus}
                        onClick={() => {
                          setConfirmStatus(false)
                          setStatusError('')
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        className="button-primary"
                        disabled={isChangingStatus}
                        onClick={handleStatusChange}
                      >
                        {isChangingStatus ? 'Guardando…' : 'Confirmar'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button className="text-button" onClick={() => setConfirmStatus(true)}>
                    {selected.activo ? 'Desactivar cliente' : 'Activar cliente'}
                  </button>
                )}
                {statusError && (
                  <p className="form-error" role="alert">
                    {statusError}
                  </p>
                )}
              </div>
            )}
          </>
        )
      )}
    </aside>
  )
}
