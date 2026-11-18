import type { ReactNode } from 'react'
import { ColonesInput } from '../../../shared/ui/ColonesInput'
import { fechaHoyCostaRica } from '../../../shared/format/fechas'
import { MAXIMO_MONTO } from '../../../shared/constants/montos'
export function Campo({
  name,
  label,
  children,
  wide = false,
}: {
  name: string
  label: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className={`field-group${wide ? ' field-wide' : ''}`}>
      <label htmlFor={name}>{label}</label>
      {children}
    </div>
  )
}
export function FechaCampo({
  name = 'fecha',
  label = 'Fecha *',
  defaultValue,
}: {
  name?: string
  label?: string
  defaultValue?: string
}) {
  return (
    <Campo name={name} label={label}>
      <input
        id={name}
        name={name}
        type="date"
        defaultValue={defaultValue ?? fechaHoyCostaRica()}
        max={fechaHoyCostaRica()}
        required
      />
    </Campo>
  )
}
export function MontoCampo({
  name = 'monto',
  label = 'Monto (₡) *',
  max = MAXIMO_MONTO,
  defaultValue,
}: {
  name?: string
  label?: string
  max?: number
  defaultValue?: number
}) {
  return (
    <Campo name={name} label={label}>
      <ColonesInput
        id={name}
        name={name}
        max={max}
        defaultValue={defaultValue === undefined ? undefined : String(defaultValue)}
        required
      />
    </Campo>
  )
}
