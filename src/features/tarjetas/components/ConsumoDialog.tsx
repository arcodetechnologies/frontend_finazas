import { useDialogForm } from '../../../shared/hooks/useDialogForm'
import { ActionButton } from '../../../shared/ui/ActionButton'
import { EditorModal } from '../../../shared/ui/EditorModal'
import { ConfirmarAccion } from '../../finanzas/components/ConfirmarAccion'
import { DetalleFinanciero } from '../../finanzas/components/DetalleFinanciero'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { nombreTarjeta } from '../types'
import { ConsumoForm } from './ConsumoForm'
import type { CatalogoTarjetasState } from '../hooks/useCatalogoTarjetas'
import type { ConsumoEditorState } from '../hooks/useConsumoEditor'

export function ConsumoDialog({
  editor,
  isAdmin,
  catalogo,
}: {
  editor: ConsumoEditorState
  isAdmin: boolean
  catalogo: CatalogoTarjetasState
}) {
  const [formPending, setFormPending] = useDialogForm(editor)
  const { mode, selected } = editor
  if (mode === 'closed') return null
  const editing = mode === 'create' || mode === 'edit'
  const title =
    mode === 'create'
      ? 'Nuevo consumo'
      : mode === 'edit'
        ? 'Editar consumo'
        : mode === 'anular'
          ? 'Anular consumo'
          : 'Detalle del consumo'

  return (
    <EditorModal
      editor={editor}
      title={title}
      description={
        editing
          ? 'Revisa la tarjeta, el estado y el monto antes de guardar.'
          : mode === 'view'
            ? 'Estado y asignación de este consumo.'
            : 'Revisa esta acción antes de continuar.'
      }
      busy={editor.isBusy || formPending}
      onClose={() => {
        if (!formPending) editor.close()
      }}

      returnFocusId="nuevo-registro"
    >
      {editing && catalogo.isLoading ? (
        <p role="status">Cargando tarjetas…</p>
      ) : editing && catalogo.error ? (
        <div role="alert">
          <p>{catalogo.error}</p>
          <button className="button-secondary" onClick={catalogo.reload}>
            Reintentar tarjetas
          </button>
        </div>
      ) : editing &&
        !catalogo.data?.some((t) => !t.eliminada || t.codigo === selected?.tipoTarjeta) ? (
        <p className="gestion-hint">
          Agrega una tarjeta en Mis tarjetas antes de registrar un consumo.
        </p>
      ) : editing ? (
        <ConsumoForm
          tarjetas={(catalogo.data ?? []).filter(
            (t) => !t.eliminada || t.codigo === selected?.tipoTarjeta,
          )}
          consumo={mode === 'edit' ? (selected ?? undefined) : undefined}
          onSave={editor.handleSave}
          onCancel={editor.close}
          onPendingChange={setFormPending}
        />
      ) : mode === 'anular' && selected ? (
        <ConfirmarAccion
          message={
            <>
              ¿Quieres anular el consumo de <strong>{selected.descripcionComercio}</strong>?
            </>
          }
          hint="El movimiento original permanece en el historial y deja de contar en los totales."
          confirmLabel="Sí, anular consumo"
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
            title={selected.descripcionComercio}
            motivo={selected.motivoAnulacion}
            fields={[
              {
                label: 'Tarjeta',
                value: nombreTarjeta(
                  selected.tipoTarjeta,
                  selected.nombreTarjeta,
                  selected.tarjetaEliminada,
                ),
              },
              { label: 'Fecha', value: formatearFecha(selected.fechaConsumo) },
              { label: 'Monto', value: formatearMoneda(selected.monto) },
              { label: 'Asignación', value: selected.detalleAsignacion },
              { label: 'Estado', value: selected.anulado ? '—' : selected.estado },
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
                onClick={() => editor.editConsumo(selected)}
              >
                Editar consumo
              </ActionButton>
            )}
            {isAdmin && !selected.anulado && (
              <button
                type="button"
                className="financiero-button-danger"
                onClick={() => editor.requestAnular(selected)}
              >
                Anular consumo
              </button>
            )}
          </div>
        </>
      ) : null}
    </EditorModal>
  )
}
