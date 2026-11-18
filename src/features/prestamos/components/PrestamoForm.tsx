import { OperacionForm } from '../../finanzas/components/OperacionForm'
import { CuentaSelect } from '../../finanzas/components/CuentaSelect'
import { CuentasStatus } from '../../finanzas/components/CuentasStatus'
import { Campo, FechaCampo, MontoCampo } from '../../finanzas/components/CamposFinancieros'
import { useCuentasFinancieras } from '../../finanzas/hooks/useCuentasFinancieras'
import { texto, monto } from '../../finanzas/formValues'
import type { GuardarPrestamo, Prestamo } from '../types'

export function PrestamoForm({
  prestamo,
  token,
  onSave,
  onCancel,
  onPendingChange,
}: {
  prestamo?: Prestamo
  token: string
  onSave: (data: GuardarPrestamo, operacionId: string) => Promise<void>
  onCancel: () => void
  onPendingChange?: (pending: boolean) => void
}) {
  const cuentas = useCuentasFinancieras(token)
  return (
    <>
      <CuentasStatus remote={cuentas} />
      <OperacionForm
        label={prestamo ? 'Guardar cambios' : 'Guardar préstamo'}
        hint="El dinero sale de la cuenta elegida. Los abonos posteriores disminuyen el saldo pendiente."
        onPendingChange={onPendingChange}
        onCancel={onCancel}
        onSubmit={async (data, operacionId) => {
          await onSave(
            {
              fechaPrestamo: texto(data, 'fecha'),
              destinatario: texto(data, 'destinatario'),
              monto: monto(data),
              descripcion: texto(data, 'descripcion') || null,
              cuentaId: texto(data, 'cuentaId'),
            },
            operacionId,
          )
        }}
      >
        <FechaCampo defaultValue={prestamo?.fechaPrestamo} />
        <Campo name="destinatario" label="Destinatario *">
          <input
            id="destinatario"
            name="destinatario"
            maxLength={150}
            required
            defaultValue={prestamo?.destinatario}
            data-modal-autofocus
          />
        </Campo>
        <CuentaSelect
          cuentas={cuentas.data ?? []}
          label="Cuenta que entrega el préstamo *"
          defaultValue={prestamo?.cuentaId ?? ''}
        />
        <MontoCampo defaultValue={prestamo?.monto} />
        <Campo wide name="descripcion" label="Condiciones o notas (opcional)">
          <textarea
            id="descripcion"
            name="descripcion"
            maxLength={300}
            defaultValue={prestamo?.descripcion ?? ''}
          />
        </Campo>
      </OperacionForm>
    </>
  )
}
