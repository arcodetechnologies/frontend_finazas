import { DetalleFinanciero } from '../../finanzas/components/DetalleFinanciero'
import { formatearMoneda } from '../../../shared/format/colones'
import { OperacionForm } from '../../finanzas/components/OperacionForm'
import { CuentaSelect } from '../../finanzas/components/CuentaSelect'
import { CuentasStatus } from '../../finanzas/components/CuentasStatus'
import { Campo, FechaCampo, MontoCampo } from '../../finanzas/components/CamposFinancieros'
import { useCuentasFinancieras } from '../../finanzas/hooks/useCuentasFinancieras'
import { texto, monto } from '../../finanzas/formValues'
import type { AbonarPrestamo, Prestamo } from '../types'

export function AbonoPrestamoForm({
  prestamo,
  token,
  onSave,
  onCancel,
  onPendingChange,
}: {
  prestamo: Prestamo
  token: string
  onSave: (data: AbonarPrestamo, operacionId: string) => Promise<void>
  onCancel: () => void
  onPendingChange?: (pending: boolean) => void
}) {
  const cuentas = useCuentasFinancieras(token)
  return (
    <>
      <DetalleFinanciero
        title={prestamo.destinatario}
        fields={[
          { label: 'Saldo pendiente', value: formatearMoneda(prestamo.saldoPendiente) },
          { label: 'Estado', value: prestamo.estado },
        ]}
      />
      <CuentasStatus remote={cuentas} />
      <OperacionForm
        label="Registrar abono"
        hint="El dinero regresa a la cuenta elegida y disminuye el saldo pendiente del préstamo."
        onPendingChange={onPendingChange}
        onCancel={onCancel}
        onSubmit={async (data, operacionId) => {
          await onSave(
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
        <FechaCampo name="fecha" label="Fecha del abono *" />
        <CuentaSelect
          cuentas={cuentas.data ?? []}
          label="Cuenta que recibe el abono *"
          defaultValue=""
        />
        <MontoCampo name="monto" label="Monto del abono (₡) *" max={prestamo.saldoPendiente} />
        <Campo wide name="nota" label="Comprobante o nota (opcional)">
          <textarea id="nota" name="nota" maxLength={300} data-modal-autofocus />
        </Campo>
      </OperacionForm>
    </>
  )
}
