import { Icon } from '../../../shared/ui/Icon'
import { claseEstadoTrabajo, formatearCantidadTrabajo, materialesDeTrabajo } from '../types'
import { formatearFecha, formatearFechaHora } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import type { Trabajo } from '../types'

export function TrabajoDetalle({ trabajo: selected }: { trabajo: Trabajo }) {
  const materiales = materialesDeTrabajo(selected)
  return (
    <>
      <div className="trabajo-detail-header">
        <div>
          <h3>{selected.codigoTrabajo}</h3>
          <p>{selected.nombreCliente}</p>
        </div>
        <span className={claseEstadoTrabajo(selected.estado)}>{selected.estado}</span>
      </div>
      <div className="trabajo-detail-meta">
        <span>
          <Icon name="briefcase" size={14} />
          {selected.tipoServicio}
        </span>
        <span>
          <Icon name="clock" size={14} />
          {formatearCantidadTrabajo(selected)}
        </span>
        <span>
          <Icon name="chart" size={14} />
          {formatearFecha(selected.fechaTrabajo)}
        </span>
      </div>
      <dl className="trabajo-details">
        {selected.tipoServicio === 'Vagoneta' && (
          <div>
            <dt>Forma de cobro</dt>
            <dd>{selected.modalidadCobro === 'Viaje' ? 'Por viaje' : 'Por hora'}</dd>
          </div>
        )}
        <div>
          <dt>{selected.modalidadCobro === 'Viaje' ? 'Precio por viaje' : 'Tarifa por hora'}</dt>
          <dd>
            {formatearMoneda(
              selected.modalidadCobro === 'Viaje'
                ? (selected.tarifaPorViaje ?? 0)
                : selected.tarifaPorHora,
            )}
          </dd>
        </div>
        {materiales.length > 0 && (
          <>
            <div>
              <dt>Transporte</dt>
              <dd>
                {formatearMoneda(
                  selected.subtotalServicio ??
                    selected.subtotal - materiales.reduce((sum, m) => sum + m.importe, 0),
                )}
              </dd>
            </div>
            {materiales.map((material, index) => (
              <div key={index}>
                <dt>Material: {material.nombre}</dt>
                <dd>
                  {material.cantidad} × {formatearMoneda(material.precioUnitario)} ={' '}
                  {formatearMoneda(material.importe)}
                </dd>
              </div>
            ))}
          </>
        )}
        <div>
          <dt>Subtotal</dt>
          <dd>{formatearMoneda(selected.subtotal)}</dd>
        </div>
        <div>
          <dt>IVA ({selected.porcentajeIva}%)</dt>
          <dd>{formatearMoneda(selected.montoTotal - selected.subtotal)}</dd>
        </div>
        <div className="trabajo-detail-total">
          <dt>Total</dt>
          <dd>{formatearMoneda(selected.montoTotal)}</dd>
        </div>
        <div>
          <dt>Abonado</dt>
          <dd>{formatearMoneda(selected.montoAbonado)}</dd>
        </div>
        <div className="trabajo-detail-saldo">
          <dt>Saldo pendiente</dt>
          <dd>{formatearMoneda(selected.saldoPendiente)}</dd>
        </div>
        {selected.pagadoInmediato && (
          <div>
            <dt>Cuenta del pago inmediato</dt>
            <dd>{selected.nombreCuenta ?? 'Cuenta no disponible'}</dd>
          </div>
        )}
      </dl>
      <div className="trabajo-description">
        <h4>Descripción</h4>
        <p>{selected.descripcion || 'Sin descripción registrada.'}</p>
      </div>
      <div className="trabajo-audit">
        <span>Registrado: {formatearFechaHora(selected.fechaCreacion)}</span>
        <span>Actualizado: {formatearFechaHora(selected.fechaActualizacion)}</span>
      </div>
      {selected.estado === 'Anulado' && (
        <div className="trabajo-annulled" role="status">
          <h4>
            Anulado el {selected.fechaAnulacion ? formatearFechaHora(selected.fechaAnulacion) : '—'}
          </h4>
          <p>{selected.motivoAnulacion || 'Sin motivo registrado.'}</p>
        </div>
      )}
    </>
  )
}
