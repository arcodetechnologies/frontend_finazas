import type { Cuenta } from '../../cuentas/types'
import { Campo } from './CamposFinancieros'
import { formatearMoneda } from '../../../shared/format/colones'
export function CuentaSelect({
  cuentas,
  name = 'cuentaId',
  label = 'Cuenta de pago *',
  defaultValue = '',
}: {
  cuentas: Cuenta[]
  name?: string
  label?: string
  defaultValue?: string
}) {
  const actual =
    defaultValue && !cuentas.some((cuenta) => cuenta.id === defaultValue)
      ? {
          id: defaultValue,
          nombreCuenta: 'Cuenta actual',
          saldoActual: 0,
          activa: false,
        }
      : null
  return (
    <Campo name={name} label={label}>
      <select name={name} id={name} required defaultValue={defaultValue}>
        <option value="">Selecciona una cuenta activa</option>
        {(actual ? [actual, ...cuentas] : cuentas)
          .filter((c) => c.activa || c.id === defaultValue)
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombreCuenta} · {formatearMoneda(c.saldoActual)}
            </option>
          ))}
      </select>
    </Campo>
  )
}
