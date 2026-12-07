import { EditorModal } from '../../../shared/ui/EditorModal'
import { ConfirmarAccion } from '../../finanzas/components/ConfirmarAccion'
import { formatearMoneda } from '../../../shared/format/colones'
import { AbonoDetalle } from './AbonoDetalle'
import { AbonoForm } from './AbonoForm'
import { AbonoEditForm } from './AbonoEditForm'
import { ActionButton } from '../../../shared/ui/ActionButton'
import type { AbonoEditorState } from '../hooks/useAbonoEditor'

export function AbonoDialog({
  editor,
  token,
  isAdmin,
}: {
  editor: AbonoEditorState
  token: string
  isAdmin: boolean
}) {
  const { mode, selected } = editor
  if (mode === 'closed') return null
  const busy = editor.isBusy
  const title =
    mode === 'create'
      ? 'Nuevo abono'
      : mode === 'edit'
        ? 'Editar abono'
        : mode === 'anular'
          ? 'Eliminar abono'
          : 'Detalle del abono'

  function cerrar() {
    editor.close()
  }

  return (
    <EditorModal
      editor={editor}
      title={title}
      description={
        mode === 'create'
          ? 'Abona a un trabajo o distribuye un monto entre los trabajos de un cliente.'
          : mode === 'anular'
            ? 'Revisa esta acción antes de continuar.'
            : 'Estado y origen del pago registrado.'
      }
      busy={busy}
      onClose={cerrar}

      returnFocusId="nuevo-registro"
      size={mode === 'view' ? 'wide' : 'default'}
    >
      {mode === 'create' ? (
        <>
          {editor.error && (
            <p className="form-error" role="alert">
              {editor.error}
            </p>
          )}
          <AbonoForm
            key={editor.formKey}
            token={token}
            pending={busy}
            isAdmin={isAdmin}
            onSave={editor.handleSave}
            onSaveCliente={editor.handleSaveCliente}
            onCancel={cerrar}
          />
        </>
      ) : mode === 'edit' && selected ? (
        <>
          {editor.error && (
            <p className="form-error" role="alert">
              {editor.error}
            </p>
          )}
          <AbonoEditForm
            key={editor.formKey}
            token={token}
            abono={selected}
            onSave={editor.handleEdit}
            onCancel={cerrar}
          />
        </>
      ) : mode === 'anular' && selected ? (
        <ConfirmarAccion
          message={
            <>
              ¿Quieres eliminar el abono de <strong>{selected.nombreCliente}</strong> por{' '}
              <strong>{formatearMoneda(selected.montoAbono)}</strong>?
            </>
          }
          hint={
            selected.anulado
              ? 'Este abono ya está anulado. Se eliminará su registro de la base de datos.'
              : 'Se eliminará el abono de la base de datos, se restaurará el saldo pendiente del trabajo y se descontará el pago de la cuenta.'
          }
          confirmLabel="Sí, eliminar abono"
          motivo
          danger
          busy={editor.isBusy}
          error={editor.error}
          onConfirm={editor.handleAnular}
          onClose={cerrar}
        />
      ) : selected ? (
        <>
          <AbonoDetalle
            abono={selected}
            isAdmin={isAdmin}
            onAnular={() => editor.requestAnular(selected)}
          />
          <div className="form-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={cerrar}
              data-modal-autofocus
            >
              Cerrar
            </button>
            {isAdmin && !selected.anulado && (
              <ActionButton tone="edit" icon="edit" onClick={() => editor.editAbono(selected)}>
                Editar abono
              </ActionButton>
            )}
          </div>
        </>
      ) : null}
    </EditorModal>
  )
}
