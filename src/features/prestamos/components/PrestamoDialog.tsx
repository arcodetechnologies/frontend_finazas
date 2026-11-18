import { useDialogForm } from '../../../shared/hooks/useDialogForm'
import { ActionButton } from '../../../shared/ui/ActionButton'
import { useState } from 'react'
import { EditorModal } from '../../../shared/ui/EditorModal'
import { ConfirmarAccion } from '../../finanzas/components/ConfirmarAccion'
import { DetalleFinanciero } from '../../finanzas/components/DetalleFinanciero'
import { Campo } from '../../finanzas/components/CamposFinancieros'
import { OperacionForm } from '../../finanzas/components/OperacionForm'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { texto } from '../../finanzas/formValues'
import { PrestamoForm } from './PrestamoForm'
import { AbonoPrestamoForm } from './AbonoPrestamoForm'
import { AbonosPrestamoDirectory } from './AbonosPrestamoDirectory'
import type { AbonoPrestamo } from '../types'
import type { PrestamoEditorState } from '../hooks/usePrestamoEditor'

export function PrestamoDialog({
  editor,
  token,
  isAdmin,
}: {
  editor: PrestamoEditorState
  token: string
  isAdmin: boolean
}) {
  const [formPending, setFormPending] = useDialogForm(editor)
  const [abonoSeleccionado, setAbonoSeleccionado] = useState<AbonoPrestamo | null>(null)
  const { mode, selected } = editor
  if (mode === 'closed' || (mode !== 'create' && !selected)) return null
  const editing = mode === 'create' || mode === 'edit'
  const detalle = editor.detalle.data?.prestamo.id === selected?.id ? editor.detalle.data : null
  const prestamo = detalle?.prestamo ?? selected!
  const title =
    mode === 'create'
      ? 'Nuevo préstamo'
      : mode === 'edit'
        ? 'Editar préstamo'
        : mode === 'abono'
          ? 'Registrar abono'
          : mode === 'estado'
            ? 'Cambiar estado'
            : mode === 'cancelar'
              ? 'Cancelar préstamo'
              : mode === 'extra'
                ? 'Anular abono'
                : 'Detalle del préstamo'

  function cerrar() {
    if (!formPending) editor.close()
  }

  return (
    <EditorModal
      editor={editor}
      title={title}
      description={
        editing
          ? 'Completa los datos e indica la cuenta que entrega el dinero.'
          : mode === 'view'
            ? 'Saldo, abonos y estado del préstamo.'
            : 'Revisa esta acción antes de continuar.'
      }
      busy={editor.isBusy || formPending}
      onClose={cerrar}

      returnFocusId="nuevo-registro"
      size={mode === 'view' ? 'wide' : 'default'}
    >
      {editing ? (
        <PrestamoForm
          prestamo={mode === 'edit' ? (selected ?? undefined) : undefined}
          token={token}
          onSave={editor.handleSave}
          onCancel={cerrar}
          onPendingChange={setFormPending}
        />
      ) : mode === 'abono' ? (
        <AbonoPrestamoForm
          prestamo={prestamo}
          token={token}
          onSave={editor.handleAbonar}
          onCancel={cerrar}
          onPendingChange={setFormPending}
        />
      ) : mode === 'estado' ? (
        <OperacionForm
          label="Confirmar estado"
          hint="Marca Pagado únicamente cuando el saldo pendiente sea cero."
          onCancel={cerrar}
          onPendingChange={setFormPending}
          onSubmit={async (data) => {
            await editor.handleEstado(texto(data, 'estado') as 'Activo' | 'Pagado')
          }}
        >
          <Campo name="estado" label="Estado del préstamo">
            <select
              id="estado"
              name="estado"
              defaultValue={prestamo.estado === 'Pagado' ? 'Pagado' : 'Activo'}
              data-modal-autofocus
            >
              <option>Activo</option>
              <option>Pagado</option>
            </select>
          </Campo>
        </OperacionForm>
      ) : mode === 'cancelar' ? (
        <ConfirmarAccion
          message={
            <>
              ¿Quieres cancelar el préstamo de <strong>{prestamo.destinatario}</strong>?
            </>
          }
          hint="Solo se puede cancelar si no tiene abonos vigentes. El dinero ya entregado no se revierte automáticamente."
          confirmLabel="Sí, cancelar préstamo"
          motivo
          danger
          busy={editor.isBusy}
          error={editor.error}
          onConfirm={editor.handleCancelar}
          onClose={cerrar}
        />
      ) : mode === 'extra' && abonoSeleccionado ? (
        <ConfirmarAccion
          message={
            <>
              ¿Quieres anular el abono de{' '}
              <strong>{formatearMoneda(abonoSeleccionado.montoAbono)}</strong>?
            </>
          }
          hint="La cuenta de destino debe conservar saldo suficiente para devolver el dinero y el préstamo recalculará su saldo."
          confirmLabel="Sí, anular abono"
          motivo
          danger
          busy={editor.isBusy}
          error={editor.error}
          onConfirm={(motivo) => editor.handleAnularAbono(abonoSeleccionado.id, motivo)}
          onClose={cerrar}
        />
      ) : (
        <>
          {editor.detalle.isLoading ? (
            <p role="status">Cargando detalle del préstamo…</p>
          ) : editor.detalle.error ? (
            <div role="alert">
              <p>{editor.detalle.error}</p>
              <button className="button-secondary" onClick={editor.detalle.reload}>
                Reintentar detalle
              </button>
            </div>
          ) : (
            <>
              <DetalleFinanciero
                title={prestamo.destinatario}
                motivo={prestamo.motivoCancelacion}
                fields={[
                  { label: 'Fecha', value: formatearFecha(prestamo.fechaPrestamo) },
                  { label: 'Cuenta origen', value: prestamo.nombreCuenta },
                  { label: 'Monto entregado', value: formatearMoneda(prestamo.monto) },
                  { label: 'Saldo pendiente', value: formatearMoneda(prestamo.saldoPendiente) },
                  { label: 'Estado', value: prestamo.estado },
                  { label: 'Notas', value: prestamo.descripcion },
                ]}
              />
              {detalle && (
                <AbonosPrestamoDirectory
                  token={token}
                  prestamoId={prestamo.id}
                  isAdmin={isAdmin}
                  onAnular={(abono) => {
                    setAbonoSeleccionado(abono)
                    editor.requestAnularAbono(prestamo)
                  }}
                />
              )}
              <div className="form-actions">
                <button
                  type="button"
                  className="button-secondary"
                  onClick={cerrar}
                  data-modal-autofocus
                >
                  Cerrar
                </button>
                {prestamo.estado !== 'Cancelado' && (
                  <ActionButton
                    tone="edit"
                    icon="edit"
                    type="button"
                    onClick={() => editor.editPrestamo(prestamo)}
                  >
                    Editar préstamo
                  </ActionButton>
                )}
                {prestamo.estado !== 'Cancelado' && prestamo.saldoPendiente === 0 && (
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => editor.requestEstado(prestamo)}
                  >
                    Cambiar estado
                  </button>
                )}
                {isAdmin &&
                  prestamo.estado !== 'Cancelado' &&
                  prestamo.saldoPendiente === prestamo.monto && (
                    <button
                      type="button"
                      className="financiero-button-danger"
                      onClick={() => editor.requestCancelar(prestamo)}
                    >
                      Cancelar préstamo
                    </button>
                  )}
              </div>
            </>
          )}
        </>
      )}
    </EditorModal>
  )
}
