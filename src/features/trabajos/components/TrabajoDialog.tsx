import { useDialogForm } from '../../../shared/hooks/useDialogForm'
import { EditorModal } from '../../../shared/ui/EditorModal'
import { Icon } from '../../../shared/ui/Icon'
import { puedeAnularTrabajo, puedeEliminarTrabajo } from '../types'
import type { TrabajoEditorState } from '../hooks/useTrabajoEditor'
import { useTrabajoCatalogos } from '../hooks/useTrabajoCatalogos'
import { TrabajoForm } from './TrabajoForm'
import { TrabajoDetalle } from './TrabajoDetalle'
import { TrabajoAnulacionForm } from './TrabajoAnulacionForm'

export function TrabajoDialog({
  editor,
  token,
  isAdmin,
}: {
  editor: TrabajoEditorState
  token: string
  isAdmin: boolean
}) {
  const [formPending, setFormPending] = useDialogForm(editor)
  const { mode, selected } = editor
  if (mode === 'closed') return null
  const editing = mode === 'create' || mode === 'edit'
  const busy = editor.isBusy || formPending
  const close = () => {
    if (!formPending) editor.close()
  }
  const title =
    mode === 'create'
      ? 'Nuevo trabajo'
      : mode === 'edit'
        ? 'Editar trabajo'
        : mode === 'annul'
          ? 'Anular trabajo'
          : mode === 'delete'
            ? 'Eliminar trabajo'
            : 'Detalle del trabajo'

  return (
    <EditorModal
      editor={editor}
      title={title}
      description={
        editing
          ? 'Completa los datos del servicio y revisa el cálculo antes de guardar.'
          : mode === 'view'
            ? 'Horas, montos y pagos en un solo lugar.'
            : 'Revisa esta acción antes de continuar.'
      }
      onClose={close}
      busy={busy}

      returnFocusId="nuevo-trabajo"
      size={editing || mode === 'view' ? 'wide' : 'default'}
    >
      {editing ? (
        <TrabajoEditorForm
          key={editor.formKey}
          editor={editor}
          token={token}
          isAdmin={isAdmin}
          onPendingChange={setFormPending}
        />
      ) : selected && mode === 'annul' ? (
        <TrabajoAnulacionForm key={editor.formKey} editor={editor} />
      ) : selected && mode === 'delete' ? (
        <div className="trabajo-confirmation" aria-busy={editor.isBusy}>
          <span className="trabajo-confirm-icon is-danger">
            <Icon name="trash" size={26} />
          </span>
          <p>
            ¿Quieres eliminar el trabajo <strong>{selected.codigoTrabajo}</strong> de{' '}
            <strong>{selected.nombreCliente}</strong>?
          </p>
          <p className="trabajo-confirm-help">
            La eliminación es permanente. Solo se pueden eliminar trabajos pendientes sin historial
            de abonos. Si necesitas conservar el registro, puedes anularlo.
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
              disabled={editor.isBusy}
              data-modal-autofocus
            >
              Cancelar
            </button>
            <button
              type="button"
              className="trabajo-button-danger"
              onClick={editor.handleDelete}
              disabled={editor.isBusy}
            >
              {editor.isBusy ? 'Eliminando…' : 'Sí, eliminar trabajo'}
            </button>
          </div>
        </div>
      ) : selected ? (
        <>
          <TrabajoDetalle trabajo={selected} />
          {selected.estado !== 'Anulado' && selected.montoAbonado > 0 && (
            <p className="trabajo-protection-note">
              No puedes anular un trabajo con abonos vigentes. Revierte los abonos primero. Su
              historial de pagos siempre se conserva.
            </p>
          )}
          <div className="form-actions trabajo-detail-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={editor.close}
              data-modal-autofocus
            >
              Cerrar
            </button>
            {isAdmin && puedeAnularTrabajo(selected) && (
              <button
                type="button"
                className="trabajo-button-warning"
                onClick={() => editor.openAnnul(selected)}
              >
                Anular trabajo
              </button>
            )}
            {isAdmin && puedeEliminarTrabajo(selected) && (
              <button
                type="button"
                className="trabajo-button-danger"
                onClick={() => editor.openDelete(selected)}
              >
                Eliminar trabajo
              </button>
            )}
            {selected.estado !== 'Anulado' && (
              <button
                type="button"
                className="trabajo-button-edit"
                onClick={() => editor.editTrabajo(selected)}
              >
                <Icon name="edit" size={16} /> Editar trabajo
              </button>
            )}
          </div>
        </>
      ) : null}
    </EditorModal>
  )
}

function TrabajoEditorForm({
  editor,
  token,
  isAdmin,
  onPendingChange,
}: {
  editor: TrabajoEditorState
  token: string
  isAdmin: boolean
  onPendingChange: (pending: boolean) => void
}) {
  // Load fresh catalogs when the form opens; the directory never loads 100 clients unnecessarily.
  const catalogos = useTrabajoCatalogos(token)
  return (
    <>
      {catalogos.error && (
        <div role="alert" className="trabajo-catalog-error">
          <p className="form-error">{catalogos.error}</p>
          <button type="button" className="button-secondary" onClick={catalogos.reload}>
            Reintentar catálogos
          </button>
        </div>
      )}
      <TrabajoForm
        trabajo={editor.mode === 'edit' ? (editor.selected ?? undefined) : undefined}
        clientes={catalogos.clientes}
        cuentas={catalogos.cuentas}
        clientesTruncados={catalogos.clientesTruncados}
        busquedaClientes={catalogos.busquedaClientes}
        onBuscarClientes={catalogos.setBusquedaClientes}
        isLoadingCatalogos={catalogos.isLoading}
        isAdmin={isAdmin}
        sugerirCodigo={editor.sugerirCodigo}
        onCrearCuenta={catalogos.agregarCuenta}
        onSave={editor.handleSave}
        onCancel={editor.close}
        onPendingChange={onPendingChange}
      />
    </>
  )
}
