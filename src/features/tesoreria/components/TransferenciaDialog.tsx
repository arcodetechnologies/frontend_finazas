import { useDialogForm } from '../../../shared/hooks/useDialogForm'
import { ActionButton } from '../../../shared/ui/ActionButton'
import { EditorModal } from '../../../shared/ui/EditorModal'
import { ConfirmarAccion } from '../../finanzas/components/ConfirmarAccion'
import { DetalleFinanciero } from '../../finanzas/components/DetalleFinanciero'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { TransferenciaForm } from './TransferenciaForm'
import type { TransferenciaEditorState } from '../hooks/useTransferenciaEditor'

export function TransferenciaDialog({
  editor,
  token,
  isAdmin,
}: {
  editor: TransferenciaEditorState
  token: string
  isAdmin: boolean
}) {
  const [formPending, setFormPending] = useDialogForm(editor)
  const { mode, selected } = editor
  if (mode === 'closed') return null
  const editing = mode === 'create' || mode === 'edit'
  const title =
    mode === 'create'
      ? 'Nueva transferencia'
      : mode === 'edit'
        ? 'Editar transferencia'
        : mode === 'anular'
          ? 'Anular transferencia'
          : 'Detalle de la transferencia'

  return (
    <EditorModal
      editor={editor}
      title={title}
      description={
        editing
          ? 'Revisa las cuentas y el monto antes de mover los fondos.'
          : mode === 'view'
            ? 'Origen, destino y estado del traslado.'
            : 'Revisa esta acción antes de continuar.'
      }
      busy={editor.isBusy || formPending}
      onClose={() => {
        if (!formPending) editor.close()
      }}

      returnFocusId="nuevo-registro"
    >
      {editing ? (
        <TransferenciaForm
          transferencia={mode === 'edit' ? (selected ?? undefined) : undefined}
          token={token}
          onSave={editor.handleSave}
          onCancel={editor.close}
          onPendingChange={setFormPending}
        />
      ) : mode === 'anular' && selected ? (
        <ConfirmarAccion
          message={
            <>
              ¿Quieres anular la transferencia de <strong>{formatearMoneda(selected.monto)}</strong>
              ?
            </>
          }
          hint="El dinero regresa a la cuenta de origen. La cuenta de destino debe conservar saldo suficiente."
          confirmLabel="Sí, anular transferencia"
          motivo
          danger
          busy={editor.isBusy}
          error={editor.error}
          onConfirm={editor.handleAnular}
          onClose={editor.close}
        />
      ) : selected ? (
        <>
          <DetalleFinanciero
            title="Detalle del traslado"
            motivo={selected.motivoAnulacion}
            fields={[
              { label: 'Fecha', value: formatearFecha(selected.fechaTransferencia) },
              { label: 'Origen', value: selected.cuentaOrigen },
              { label: 'Destino', value: selected.cuentaDestino },
              { label: 'Monto', value: formatearMoneda(selected.monto) },
              { label: 'Estado', value: selected.estado },
              { label: 'Referencia', value: selected.descripcion },
            ]}
          />
          <div className="form-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={editor.close}
              data-modal-autofocus
            >
              Cerrar
            </button>
            {selected.estado !== 'Anulado' && (
              <ActionButton
                tone="edit"
                icon="edit"
                type="button"
                onClick={() => editor.editTransferencia(selected)}
              >
                Editar transferencia
              </ActionButton>
            )}
            {isAdmin && selected.estado !== 'Anulado' && (
              <button
                type="button"
                className="financiero-button-danger"
                onClick={() => editor.requestAnular(selected)}
              >
                Anular transferencia
              </button>
            )}
          </div>
        </>
      ) : null}
    </EditorModal>
  )
}
