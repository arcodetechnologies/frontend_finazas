import { Modal } from '../../../shared/ui/Modal'
import { Icon } from '../../../shared/ui/Icon'
import { ClienteForm } from './ClienteForm'
import type { ClienteEditorState } from '../hooks/useClienteEditor'

export function ClienteDialog({ editor }: { editor: ClienteEditorState }) {
  const { mode, selected, isBusy } = editor
  if (mode === 'closed') return null
  const confirming = mode === 'delete' || mode === 'status'
  const title =
    mode === 'create'
      ? 'Nuevo cliente'
      : mode === 'edit'
        ? 'Editar cliente'
        : mode === 'delete'
          ? 'Eliminar cliente'
          : mode === 'status'
            ? selected?.activo
              ? 'Desactivar cliente'
              : 'Activar cliente'
            : 'Datos del cliente'

  return (
    <Modal
      title={title}
      description={
        mode === 'create' || mode === 'edit'
          ? 'Completa los datos de contacto de tu cliente.'
          : confirming
            ? 'Revisa esta acción antes de continuar.'
            : 'La información de contacto, en un solo lugar.'
      }
      busy={isBusy}
      onClose={editor.close}
      contentKey={`${mode}-${editor.formKey}`}
      returnFocusId="nuevo-cliente"
    >
      {mode === 'create' || mode === 'edit' ? (
        <ClienteForm
          key={editor.formKey}
          cliente={mode === 'edit' ? (selected ?? undefined) : undefined}
          onSave={editor.handleSave}
          onCancel={editor.close}
        />
      ) : selected && confirming ? (
        <div className="cliente-confirmation" aria-busy={isBusy}>
          <span className={`cliente-confirm-icon ${mode === 'delete' ? 'is-danger' : ''}`}>
            <Icon name={mode === 'delete' ? 'trash' : 'power'} size={26} />
          </span>
          <p>
            ¿Quieres {mode === 'delete' ? 'eliminar' : selected.activo ? 'desactivar' : 'activar'} a{' '}
            <strong>{selected.nombreCompleto}</strong>?
          </p>
          <p className="cliente-confirm-help">
            {mode === 'delete'
              ? 'Esta acción es permanente. Solo se pueden eliminar clientes sin trabajos, abonos ni cotizaciones.'
              : selected.activo
                ? 'Dejará de aparecer al registrar nuevos trabajos o cotizaciones. Sus datos y su historial se conservarán y podrás activarlo de nuevo.'
                : 'Volverá a estar disponible al registrar trabajos y cotizaciones.'}
          </p>
          {editor.error && (
            <p className="form-error" role="alert">
              {editor.error}
            </p>
          )}
          <div className="form-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={editor.close}
              disabled={isBusy}
              data-modal-autofocus
            >
              Cancelar
            </button>
            {mode === 'delete' && editor.hasHistory ? (
              selected.activo && (
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => editor.requestStatus(selected)}
                >
                  Desactivar en su lugar
                </button>
              )
            ) : (
              <button
                type="button"
                className={mode === 'delete' ? 'cliente-danger-button' : 'button-primary'}
                onClick={mode === 'delete' ? editor.handleDelete : editor.handleStatusChange}
                disabled={isBusy}
              >
                {isBusy
                  ? 'Procesando…'
                  : mode === 'delete'
                    ? 'Sí, eliminar cliente'
                    : selected.activo
                      ? 'Sí, desactivar cliente'
                      : 'Sí, activar cliente'}
              </button>
            )}
          </div>
        </div>
      ) : selected ? (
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
          <div className="form-actions">
            <button className="button-secondary" onClick={editor.close} data-modal-autofocus>
              Cerrar
            </button>
            <button className="button-primary" onClick={() => editor.startEdit(selected)}>
              <Icon name="edit" size={16} /> Editar cliente
            </button>
          </div>
        </>
      ) : null}
    </Modal>
  )
}
