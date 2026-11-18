import { useDialogForm } from '../../../shared/hooks/useDialogForm'
import { EditorModal } from '../../../shared/ui/EditorModal'
import { ConfirmarAccion } from '../../finanzas/components/ConfirmarAccion'
import { DetalleFinanciero } from '../../finanzas/components/DetalleFinanciero'
import { OperacionForm } from '../../finanzas/components/OperacionForm'
import { CuentaSelect } from '../../finanzas/components/CuentaSelect'
import { CuentasStatus } from '../../finanzas/components/CuentasStatus'
import { Campo, FechaCampo, MontoCampo } from '../../finanzas/components/CamposFinancieros'
import { texto, monto } from '../../finanzas/formValues'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { AbonosDeuda } from '../AbonosDeuda'
import type { DeudaEditorState } from '../hooks/useDeudaEditor'

export function DeudaDialog({
  editor,
  token,
  isAdmin,
}: {
  editor: DeudaEditorState
  token: string
  isAdmin: boolean
}) {
  const [formPending, setFormPending] = useDialogForm(editor)
  const { mode, selected } = editor
  if (mode === 'closed') return null
  const editando = mode === 'create' || mode === 'abono'
  const confirmando = mode === 'anular' || mode === 'extra'
  const busy = editor.isBusy || formPending
  const title =
    mode === 'create'
      ? 'Nueva deuda'
      : mode === 'abono'
        ? 'Registrar pago de deuda'
        : mode === 'anular'
          ? 'Anular deuda'
          : mode === 'extra'
            ? 'Anular pago de deuda'
            : 'Detalle de la deuda'

  function cerrar() {
    if (!formPending) editor.close()
  }

  return (
    <EditorModal
      editor={editor}
      title={title}
      description={
        editando
          ? 'Completa los datos de la deuda y revisa el monto antes de continuar.'
          : confirmando
            ? 'Revisa esta acción antes de continuar.'
            : 'Compromisos, pagos e historial de esta deuda.'
      }
      busy={busy}
      onClose={cerrar}

      returnFocusId="nuevo-registro"
      size={mode === 'view' ? 'wide' : 'default'}
    >
      {mode === 'create' ? (
        <OperacionForm
          label="Guardar deuda"
          hint="Registrar la deuda no mueve dinero. El saldo de caja cambia al pagarla."
          onCancel={cerrar}
          onPendingChange={setFormPending}
          onSubmit={async (data, operacionId) => {
            await editor.handleCrear(
              {
                fechaDeuda: texto(data, 'fecha'),
                acreedor: texto(data, 'acreedor'),
                montoTotal: monto(data),
                descripcion: texto(data, 'descripcion') || null,
              },
              operacionId,
            )
          }}
        >
          <FechaCampo />
          <Campo name="acreedor" label="Acreedor *">
            <input
              id="acreedor"
              name="acreedor"
              maxLength={150}
              required
              placeholder="Proveedor o entidad bancaria"
              data-modal-autofocus
            />
          </Campo>
          <MontoCampo label="Monto original (₡) *" />
          <Campo wide name="descripcion" label="Concepto (opcional)">
            <textarea id="descripcion" name="descripcion" maxLength={300} />
          </Campo>
        </OperacionForm>
      ) : mode === 'abono' && selected ? (
        <>
          <DetalleFinanciero
            title={selected.acreedor}
            fields={[
              { label: 'Saldo por pagar', value: formatearMoneda(selected.saldoPendiente) },
              { label: 'Estado', value: selected.estado },
            ]}
          />
          <CuentasStatus remote={editor.cuentas} />
          <OperacionForm
            label="Registrar pago de deuda"
            hint="Se descontará el dinero de la cuenta y disminuirá el saldo de la deuda."
            onCancel={cerrar}
            onPendingChange={setFormPending}
            onSubmit={async (data, operacionId) => {
              await editor.handlePagar(
                {
                  cuentaId: texto(data, 'cuentaId'),
                  fechaAbono: texto(data, 'fecha'),
                  montoAbono: monto(data),
                  nota: texto(data, 'nota') || null,
                },
                operacionId,
              )
            }}
          >
            <FechaCampo />
            <CuentaSelect cuentas={editor.cuentas.data ?? []} />
            <MontoCampo max={selected.saldoPendiente} />
            <Campo wide name="nota" label="Comprobante o nota (opcional)">
              <textarea id="nota" name="nota" maxLength={300} data-modal-autofocus />
            </Campo>
          </OperacionForm>
        </>
      ) : mode === 'anular' && selected ? (
        <ConfirmarAccion
          message={
            <>
              ¿Quieres anular la deuda de <strong>{selected.acreedor}</strong>?
            </>
          }
          hint="Solo se puede anular si no tiene pagos vigentes. El historial y los movimientos se conservan."
          confirmLabel="Sí, anular deuda"
          motivo
          danger
          busy={editor.isBusy}
          error={editor.error}
          onConfirm={editor.handleAnular}
          onClose={cerrar}
        />
      ) : mode === 'extra' && selected ? (
        <ConfirmarAccion
          message={<>¿Quieres anular el pago registrado para {selected.acreedor}?</>}
          hint="El dinero vuelve a la cuenta de origen y la deuda recupera el saldo. El movimiento original permanece en el historial."
          confirmLabel="Sí, anular pago"
          motivo
          danger
          busy={editor.isBusy}
          error={editor.error}
          onConfirm={editor.handleAnularAbono}
          onClose={cerrar}
        />
      ) : selected ? (
        <>
          <DetalleFinanciero
            title={selected.acreedor}
            motivo={selected.motivoAnulacion}
            fields={[
              { label: 'Fecha', value: formatearFecha(selected.fechaDeuda) },
              { label: 'Estado', value: selected.estado },
              { label: 'Monto original', value: formatearMoneda(selected.montoTotal) },
              { label: 'Por pagar', value: formatearMoneda(selected.saldoPendiente) },
              { label: 'Concepto', value: selected.descripcion || '—' },
            ]}
          />
          <AbonosDeuda
            token={token}
            deudaId={selected.id}
            isAdmin={isAdmin}
            disabled={busy}
            onAnular={(pagoId) => editor.requestAnularAbono(selected, pagoId)}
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
            {isAdmin && selected.estado !== 'Anulado' && (
              <button
                type="button"
                className="financiero-button-danger"
                onClick={() => editor.requestAnular(selected)}
              >
                Anular deuda
              </button>
            )}
          </div>
        </>
      ) : null}
    </EditorModal>
  )
}
