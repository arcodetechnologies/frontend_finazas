import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import {
  duracionCotizada,
  minutosCotizados,
  referenciaCotizacion,
  resumirServicios,
} from '../documentoCotizacion'
import type { Cotizacion } from '../types'
import './CotizacionDocumento.css'

export function CotizacionDocumento({ cotizacion }: { cotizacion: Cotizacion }) {
  const servicios = resumirServicios(cotizacion.items)
  return (
    <article className="cotizacion-documento" aria-label="Documento de cotización PIS">
      <header className="cotizacion-marca">
        <div className="cotizacion-empresa">
          <div className="cotizacion-logo">
            <img
              src="/brand/pis-logo.png"
              alt="PIS Movimientos de tierra"
              width={500}
              height={500}
            />
          </div>
          <div>
            <strong>PIS</strong>
            <p>Movimientos de tierra</p>
            <small>Servicios de maquinaria</small>
          </div>
        </div>
        <div className="cotizacion-referencia">
          <h3>Cotización</h3>
          <p>{referenciaCotizacion(cotizacion)}</p>
          <small>Fecha: {formatearFecha(cotizacion.fecha)}</small>
        </div>
      </header>
      <div className="cotizacion-destinatario">
        <div>
          <span>Preparado para</span>
          <strong>{cotizacion.nombreCliente}</strong>
        </div>
        <div>
          <span>Válida hasta</span>
          <strong>{formatearFecha(cotizacion.validaHasta)}</strong>
          <small>Vigencia: {cotizacion.validezDias} días</small>
        </div>
      </div>
      <h4>Detalle de servicios</h4>
      <p className="cotizacion-moneda">Montos en colones (CRC). Duración en horas y minutos.</p>
      <div
        className="cotizacion-tabla-scroll"
        role="region"
        aria-label="Servicios de la cotización"
        tabIndex={0}
      >
        <table className="cotizacion-tabla">
          <caption className="sr-only">Servicios, horas, tarifa e importe de la cotización</caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Servicio / descripción</th>
              <th scope="col">Horas</th>
              <th scope="col">Tarifa / hora</th>
              <th scope="col">Importe</th>
            </tr>
          </thead>
          <tbody>
            {cotizacion.items.map((item, index) => (
              <tr key={item.id}>
                <td>{index + 1}</td>
                <td>
                  <strong>{item.equipo}</strong>
                  <p>{item.descripcion || 'Sin descripción adicional.'}</p>
                </td>
                <td>{duracionCotizada(minutosCotizados(item.cantidadHoras))}</td>
                <td>{formatearMoneda(item.tarifaPorHora)}</td>
                <td>
                  <strong>{formatearMoneda(item.monto)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="cotizacion-resumen-documento">
        <section aria-label="Horas totales por servicio">
          <h4>Horas totales por servicio</h4>
          <dl className="cotizacion-horas">
            {servicios.map((servicio) => (
              <div key={servicio.equipo}>
                <dt>{servicio.equipo}</dt>
                <dd>
                  {duracionCotizada(servicio.minutos)}
                  <small>{formatearMoneda(servicio.monto)}</small>
                </dd>
              </div>
            ))}
            <div className="cotizacion-horas-total">
              <dt>Total de horas</dt>
              <dd>{duracionCotizada(servicios.reduce((sum, s) => sum + s.minutos, 0))}</dd>
            </div>
          </dl>
        </section>
        <section aria-label="Resumen de importes">
          <h4>Resumen</h4>
          <dl className="cotizacion-importes">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatearMoneda(cotizacion.subtotal)}</dd>
            </div>
            {cotizacion.porcentajeIva > 0 && (
              <div>
                <dt>IVA ({cotizacion.porcentajeIva}%)</dt>
                <dd>{formatearMoneda(cotizacion.montoTotal - cotizacion.subtotal)}</dd>
              </div>
            )}
            <div className="cotizacion-total-documento">
              <dt>Total</dt>
              <dd>{formatearMoneda(cotizacion.montoTotal)}</dd>
            </div>
          </dl>
        </section>
      </div>
      {cotizacion.terminosCondiciones && (
        <section className="cotizacion-condiciones">
          <h4>Condiciones</h4>
          <p>{cotizacion.terminosCondiciones}</p>
        </section>
      )}
      <footer>Gracias por confiar en PIS Movimientos de tierra.</footer>
    </article>
  )
}
