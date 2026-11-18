import { useState } from 'react'
import { ColonesInput } from '../../../shared/ui/ColonesInput'
import type { FormEvent } from 'react'
import { tiposCuenta } from '../types'
import type { Cuenta, TipoCuenta } from '../types'

export function CuentaForm({
  cuenta,
  pending,
  onSave,
  onCancel,
}: {
  cuenta?: Cuenta
  pending: boolean
  onSave: (nombre: string, montoInicial?: number, tipoCuenta?: TipoCuenta) => Promise<void>
  onCancel: () => void
}) {
  const [nombre, setNombre] = useState(cuenta?.nombreCuenta ?? '')
  const [tipoCuenta, setTipoCuenta] = useState<TipoCuenta | ''>(cuenta?.tipoCuenta ?? '')
  const [error, setError] = useState('')
  const [montoInicial, setMontoInicial] = useState<string | null>('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    if (!nombre.trim() || nombre.trim().length > 100) {
      setError('Escribe un nombre de cuenta de hasta 100 caracteres.')
      return
    }
    setError('')
    if (
      !cuenta &&
      (montoInicial === null ||
        (montoInicial.trim() &&
          (!/^\d+(?:\.\d{1,2})?$/.test(montoInicial.trim()) ||
            Number(montoInicial) > 9_999_999_999.99)))
    ) {
      setError(
        'El saldo inicial debe ser cero o positivo, con máximo dos decimales y hasta 9.999.999.999,99.',
      )
      return
    }
    try {
      if (tipoCuenta)
        await onSave(
          nombre.trim(),
          !cuenta && montoInicial?.trim() ? Number(montoInicial) : undefined,
          tipoCuenta,
        )
      else if (!cuenta && montoInicial?.trim()) await onSave(nombre.trim(), Number(montoInicial))
      else await onSave(nombre.trim())
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo guardar la cuenta.')
    }
  }
  return (
    <form onSubmit={submit} aria-busy={pending} noValidate>
      <div className="field-group">
        <label htmlFor="cuenta-nombre">Nombre de la cuenta *</label>
        <input
          id="cuenta-nombre"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={100}
          disabled={pending}
          required
          placeholder="Ej. Caja principal o SINPE BCR"
          data-modal-autofocus
        />
      </div>
      <div className="field-group">
        <label htmlFor="cuenta-tipo">Grupo de la cuenta</label>
        <select
          id="cuenta-tipo"
          value={tipoCuenta}
          disabled={pending}
          onChange={(event) => setTipoCuenta(event.target.value as TipoCuenta | '')}
        >
          <option value="">Según el nombre (automático)</option>
          {tiposCuenta.map((tipo) => (
            <option key={tipo} value={tipo}>
              {tipo === 'Otra' ? 'Otra cuenta' : tipo}
            </option>
          ))}
        </select>
        <small>
          Inicio suma las cuentas activas de Efectivo, BCR, BAC y Mutual por separado. Las otras
          cuentas quedan fuera de ese total.
        </small>
      </div>
      {!cuenta && (
        <div className="field-group">
          <label htmlFor="cuenta-monto-inicial">
            Saldo inicial <span>Opcional</span>
          </label>
          <ColonesInput
            id="cuenta-monto-inicial"
            min={0}
            value={montoInicial}
            onValueChange={setMontoInicial}
            disabled={pending}
          />
          <small>
            Dinero que la cuenta ya tiene. Si lo dejas vacío, empieza en cero y no genera un
            movimiento de apertura.
          </small>
        </div>
      )}
      <p className="gestion-hint">
        {cuenta
          ? 'Cambiar el nombre o el grupo no modifica el saldo ni el historial de la cuenta.'
          : 'Un saldo inicial mayor que cero se guarda con su movimiento de apertura. Los pagos posteriores actualizan el saldo automáticamente.'}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="button-secondary" disabled={pending} onClick={onCancel}>
          Cancelar
        </button>
        <button className="button-primary" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar cuenta'}
        </button>
      </div>
    </form>
  )
}
