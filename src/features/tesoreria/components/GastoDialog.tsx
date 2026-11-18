import { useDialogForm } from '../../../shared/hooks/useDialogForm'
import { ActionButton } from '../../../shared/ui/ActionButton'
import { EditorModal } from '../../../shared/ui/EditorModal'
import { ConfirmarAccion } from '../../finanzas/components/ConfirmarAccion'
import { DetalleFinanciero } from '../../finanzas/components/DetalleFinanciero'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { GastoForm } from './GastoForm'
import type { GastoEditorState } from '../hooks/useGastoEditor'

export function GastoDialog({
  editor,
  token,
  isAdmin,
}: {
  editor: GastoEditorState
  token: string
  isAdmin: boolean
}) {
  const [formPending, setFormPending] = useDialogForm(editor)
  const { mode, selected } = editor
  if (mode === 'closed') return null
  const editing = mode === 'create' || mode === 'edit'
  const busy = editor.isBusy || formPending
  const title =
    mode === 'create'
      ? 'Nuevo gasto'
      : mode === 'edit'
        ? 'Editar gasto'
        : mode === 'anular'
          ? 'Anular gasto'
          : 'Detalle del gasto'

  return (
    <EditorModal
      editor={editor}
      title={title}
      description={
        editing
          ? 'Revisa el concepto, la cuenta y el monto antes de guardar.'
          : mode === 'view'
            ? 'Historial y estado de este gasto.'
            : 'Revisa esta acción antes de continuar.'
      }
      busy={busy}
      onClose={() => {
        if (!formPending) editor.close()
      }}

      returnFocusId="nuevo-registro"
    >
      {editing ? (
        <GastoForm
          gasto={mode === 'edit' ? (selected ?? undefined) : undefined}
          token={token}
          onSave={editor.handleSave}
          onCancel={editor.close}
          onPendingChange={setFormPending}
        />
      ) : mode === 'anular' && selected ? (
        <ConfirmarAccion
          message={
            <>
              ¿Quieres anular el gasto <strong>{selected.descripcion}</strong>?
            </>
          }
          hint="El dinero vuelve a la cuenta y el movimiento original permanece en el historial."
          confirmLabel="Sí, anular gasto"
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
            title={selected.descripcion}
            motivo={selected.motivoAnulacion}
            fields={[
              { label: 'Fecha', value: formatearFecha(selected.fechaGasto) },
              { label: 'Categoría', value: selected.tipoGasto },
              { label: 'Cuenta', value: selected.nombreCuenta },
              { label: 'Monto', value: formatearMoneda(selected.montoGasto) },
              { label: 'Estado', value: selected.anulado ? 'Anulado' : 'Activo' },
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
            {!selected.anulado && (
              <ActionButton
                tone="edit"
                icon="edit"
                type="button"
                onClick={() => editor.editGasto(selected)}
              >
                Editar gasto
              </ActionButton>
            )}
            {isAdmin && !selected.anulado && (
              <button
                type="button"
                className="financiero-button-danger"
                onClick={() => editor.requestAnular(selected)}
              >
                Anular gasto
              </button>
            )}
          </div>
        </>
      ) : null}
    </EditorModal>
  )
}
