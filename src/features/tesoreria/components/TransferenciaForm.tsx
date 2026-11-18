import { OperacionForm } from '../../finanzas/components/OperacionForm'
import { CuentaSelect } from '../../finanzas/components/CuentaSelect'
import { CuentasStatus } from '../../finanzas/components/CuentasStatus'
import { Campo, FechaCampo, MontoCampo } from '../../finanzas/components/CamposFinancieros'
import { useCuentasFinancieras } from '../../finanzas/hooks/useCuentasFinancieras'
import { texto, monto } from '../../finanzas/formValues'
import type { GuardarTransferencia, Transferencia } from '../types'

export function TransferenciaForm({
  transferencia,
  token,
  onSave,
  onCancel,
  onPendingChange,
}: {
  transferencia?: Transferencia
  token: string
  onSave: (data: GuardarTransferencia, operacionId: string) => Promise<void>
  onCancel: () => void
  onPendingChange?: (pending: boolean) => void
}) {
  const cuentas = useCuentasFinancieras(token)
  return (
    <>
      <CuentasStatus remote={cuentas} />
      <OperacionForm
        label={transferencia ? 'Guardar cambios' : 'Transferir fondos'}
        hint="El importe sale de la cuenta de origen y se suma a la cuenta de destino."
        onPendingChange={onPendingChange}
        onCancel={onCancel}
        onSubmit={async (data, operacionId) => {
          const cuentaOrigenId = texto(data, 'cuentaOrigenId')
          const cuentaDestinoId = texto(data, 'cuentaDestinoId')
          if (cuentaOrigenId === cuentaDestinoId)
            throw new Error('Selecciona dos cuentas distintas.')
          const payload = {
            fechaTransferencia: texto(data, 'fecha'),
            cuentaOrigenId,
            cuentaDestinoId,
            monto: monto(data),
            descripcion: texto(data, 'descripcion') || null,
          }
          await onSave(payload, operacionId)
        }}
      >
        <FechaCampo defaultValue={transferencia?.fechaTransferencia} />
        <CuentaSelect
          cuentas={cuentas.data ?? []}
          name="cuentaOrigenId"
          label="Cuenta de origen *"
          defaultValue={transferencia?.cuentaOrigenId}
        />
        <CuentaSelect
          cuentas={cuentas.data ?? []}
          name="cuentaDestinoId"
          label="Cuenta de destino *"
          defaultValue={transferencia?.cuentaDestinoId}
        />
        <MontoCampo defaultValue={transferencia?.monto} />
        <Campo wide name="descripcion" label="Referencia o motivo (opcional)">
          <textarea
            id="descripcion"
            name="descripcion"
            maxLength={300}
            defaultValue={transferencia?.descripcion ?? ''}
            data-modal-autofocus
          />
        </Campo>
      </OperacionForm>
    </>
  )
}
