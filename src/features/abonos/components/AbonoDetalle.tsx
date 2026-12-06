import { formatearFecha, formatearFechaHora } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import type { Abono } from '../types'

/** Detalle presentacional: la anulación se confirma en `AbonoDialog`. */
export function AbonoDetalle({
  abono,
  isAdmin,
  onAnular,
}: {
  abono: Abono
  isAdmin: boolean
  onAnular: () => void
}) {
  return (
    <>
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
          <p>El importe ya fue revertido.</p>
          {isAdmin && (
            <button type="button" className="button-secondary" onClick={onAnular}>
              Eliminar abono
            </button>
          )}
        </div>
      ) : !abono.permiteAnular ? (
        <p className="gestion-hint">
          Este registro requiere revisión de su movimiento de origen antes de anularse.
        </p>
      ) : (
        isAdmin && (
          <button type="button" className="button-secondary" onClick={onAnular}>
            Eliminar abono
          </button>
        )
      )}
    </>
  )
}
