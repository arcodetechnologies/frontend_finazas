import { OperacionForm } from '../../finanzas/components/OperacionForm'
import { CuentaSelect } from '../../finanzas/components/CuentaSelect'
import { CuentasStatus } from '../../finanzas/components/CuentasStatus'
import { Campo, FechaCampo, MontoCampo } from '../../finanzas/components/CamposFinancieros'
import { useCuentasFinancieras } from '../../finanzas/hooks/useCuentasFinancieras'
import { texto, monto } from '../../finanzas/formValues'
import { categoriasGasto } from '../types'
import type { Gasto, GuardarGasto } from '../types'

export function GastoForm({
  gasto,
  token,
  onSave,
  onCancel,
  onPendingChange,
}: {
  gasto?: Gasto
  token: string
  onSave: (data: GuardarGasto, operacionId: string) => Promise<void>
  onCancel: () => void
  onPendingChange?: (pending: boolean) => void
}) {
  const cuentas = useCuentasFinancieras(token)
  return (
    <>
      <CuentasStatus remote={cuentas} />
      <OperacionForm
        label={gasto ? 'Guardar cambios' : 'Guardar gasto'}
        hint="El gasto se descuenta de la cuenta seleccionada. Revisa el monto antes de guardar."
        onPendingChange={onPendingChange}
        onCancel={onCancel}
        onSubmit={async (data, operacionId) => {
          await onSave(
            {
              fechaGasto: texto(data, 'fecha'),
              montoGasto: monto(data),
              descripcion: texto(data, 'descripcion'),
              tipoGasto: texto(data, 'tipoGasto'),
              cuentaId: texto(data, 'cuentaId'),
            },
            operacionId,
          )
        }}
      >
        <Campo wide name="descripcion" label="Concepto *">
          <input
            id="descripcion"
            name="descripcion"
            maxLength={300}
            required
            defaultValue={gasto?.descripcion}
            placeholder="Ej. Combustible de maquinaria"
            data-modal-autofocus
          />
        </Campo>
        <FechaCampo defaultValue={gasto?.fechaGasto} />
        <Campo name="tipoGasto" label="Categoría *">
          <select
            id="tipoGasto"
            name="tipoGasto"
            defaultValue={gasto?.tipoGasto ?? categoriasGasto[0]}
          >
            {categoriasGasto.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Campo>
        <CuentaSelect
          cuentas={cuentas.data ?? []}
          defaultValue={gasto?.cuentaId}
          label="Cuenta de pago *"
        />
        <MontoCampo defaultValue={gasto?.montoGasto} />
      </OperacionForm>
    </>
  )
}
