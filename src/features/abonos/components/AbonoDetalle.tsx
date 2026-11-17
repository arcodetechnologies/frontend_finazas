import { useState } from 'react'
import { formatearFecha, formatearFechaHora, formatearMoneda } from '../../trabajos/types'
import type { Abono } from '../types'

export function AbonoDetalle({
  abono,
  isAdmin,
  pending,
  onAnular,
}: {
  abono: Abono
  isAdmin: boolean
  pending: boolean
  onAnular: (motivo: string) => Promise<void>
}) {
  const [confirm, setConfirm] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  async function anular() {
    if (pending) return
    if (!motivo.trim() || motivo.trim().length > 250) {
      setError('Indica un motivo de hasta 250 caracteres.')
      return
    }
    setError('')
    try {
      await onAnular(motivo.trim())
      setConfirm(false)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo anular el abono.')
    }
  }
  return (
    <>
      <h2>Detalle del abono</h2>
      <span className={`gestion-badge ${abono.anulado ? 'is-inactive' : ''}`}>
        {abono.anulado ? 'Anulado' : 'Registrado'}
      </span>
      <div className="gestion-summary">
        Monto registrado<strong>{formatearMoneda(abono.montoAbono)}</strong>
        <small>
          {abono.origen === 'PagoInmediato' ? 'Pago inmediato del trabajo' : 'Abono manual'}
        </small>
      </div>
      <dl className="gestion-details">
        <div>
          <dt>Trabajo</dt>
          <dd>{abono.codigoTrabajo}</dd>
        </div>
        <div>
          <dt>Cliente</dt>
          <dd>{abono.nombreCliente}</dd>
        </div>
        <div>
          <dt>Cuenta receptora</dt>
          <dd>{abono.nombreCuenta}</dd>
        </div>
        <div>
          <dt>Fecha del pago</dt>
          <dd>{formatearFecha(abono.fechaAbono)}</dd>
        </div>
        <div>
          <dt>Registrado en el sistema</dt>
          <dd>{formatearFechaHora(abono.fechaRegistro)}</dd>
        </div>
      </dl>
      <p>{abono.nota || 'Sin nota registrada.'}</p>
      {abono.anulado ? (
        <div className="gestion-confirm">
          <h3>Abono anulado</h3>
          <p>{abono.motivoAnulacion}</p>
          <small>{abono.fechaAnulacion && formatearFechaHora(abono.fechaAnulacion)}</small>
          <p>El original se conserva y un movimiento de reversión respalda la anulación.</p>
        </div>
      ) : !abono.permiteAnular ? (
        <p className="gestion-hint">
          Este registro requiere revisión de su movimiento de origen antes de anularse.
        </p>
      ) : (
        isAdmin &&
        (confirm ? (
          <div className="gestion-confirm">
            <p>
              Se devolverá este monto al saldo pendiente del trabajo y se descontará de la cuenta
              original. El historial se conservará.
            </p>
            <label htmlFor="abono-motivo">Motivo de anulación *</label>
            <textarea
              id="abono-motivo"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={250}
              disabled={pending}
              rows={3}
            />
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button
                className="button-secondary"
                disabled={pending}
                onClick={() => {
                  setConfirm(false)
                  setError('')
                }}
              >
                Cancelar
              </button>
              <button className="button-primary" disabled={pending} onClick={() => void anular()}>
                {pending ? 'Anulando…' : 'Confirmar anulación'}
              </button>
            </div>
          </div>
        ) : (
          <button className="button-secondary" onClick={() => setConfirm(true)}>
            Anular abono
          </button>
        ))
      )}
    </>
  )
}
