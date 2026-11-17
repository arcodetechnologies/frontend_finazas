import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Cuenta } from '../types'

export function CuentaForm({
  cuenta,
  pending,
  onSave,
  onCancel,
}: {
  cuenta?: Cuenta
  pending: boolean
  onSave: (nombre: string, montoInicial?: number) => Promise<void>
  onCancel: () => void
}) {
  const [nombre, setNombre] = useState(cuenta?.nombreCuenta ?? '')
  const [error, setError] = useState('')
  const [montoInicial, setMontoInicial] = useState('')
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
      montoInicial.trim() &&
      (!/^\d+(?:\.\d{1,2})?$/.test(montoInicial.trim()) || Number(montoInicial) > 9_999_999_999.99)
    ) {
      setError(
        'El saldo inicial debe ser cero o positivo, con máximo dos decimales y hasta 9.999.999.999,99.',
      )
      return
    }
    try {
      if (!cuenta && montoInicial.trim()) await onSave(nombre.trim(), Number(montoInicial))
      else await onSave(nombre.trim())
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo guardar la cuenta.')
    }
  }
  return (
    <form onSubmit={submit} aria-busy={pending} noValidate>
      <h2>{cuenta ? 'Renombrar cuenta' : 'Nueva cuenta o caja'}</h2>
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
        />
      </div>
      {!cuenta && (
        <div className="field-group">
          <label htmlFor="cuenta-monto-inicial">
            Saldo inicial <span>Opcional</span>
          </label>
          <input
            id="cuenta-monto-inicial"
            type="number"
            inputMode="decimal"
            min="0"
            max="9999999999.99"
            step="0.01"
            value={montoInicial}
            onChange={(e) => setMontoInicial(e.target.value)}
            disabled={pending}
            placeholder="0.00"
          />
          <small>
            Dinero que la cuenta ya tiene. Si lo dejas vacío, empieza en cero y no genera un
            movimiento de apertura.
          </small>
        </div>
      )}
      <p className="gestion-hint">
        {cuenta
          ? 'Renombrar no modifica el saldo ni el historial de la cuenta.'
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
