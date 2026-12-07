import { formatearMoneda } from '../../../shared/format/colones'
import { formatearFecha } from '../../../shared/format/fechas'
import type { DistribucionAbonoCliente as Distribucion } from '../types'

export function DistribucionAbonoCliente({ distribucion }: { distribucion: Distribucion }) {
  return (
    <section aria-label="Distribución del abono" className="gestion-card">
      <h3>Distribución del abono</h3>
      <p>
        Se aplicará a los trabajos más antiguos del cliente, incluidos los que tienen abonos
        parciales.
      </p>
      {distribucion.trabajosPendientes === 0 ? (
        <p>Este cliente no tiene trabajos con saldo pendiente.</p>
      ) : distribucion.aplicaciones.length > 0 ? (
        <div
          className="gestion-table-wrap"
          role="region"
          aria-label="Trabajos que reciben el abono"
          tabIndex={0}
        >
          <table className="gestion-table">
            <thead>
              <tr>
                <th>Trabajo</th>
                <th>Saldo actual</th>
                <th>Abono</th>
                <th>Saldo restante</th>
                <th>Estado final</th>
              </tr>
            </thead>
            <tbody>
              {distribucion.aplicaciones.map((a) => (
                <tr key={a.trabajoId}>
                  <td>
                    {a.codigoTrabajo}
                    <small>{formatearFecha(a.fechaTrabajo)}</small>
                  </td>
                  <td>{formatearMoneda(a.saldoAnterior)}</td>
                  <td>{formatearMoneda(a.montoAbono)}</td>
                  <td>{formatearMoneda(a.saldoRestante)}</td>
                  <td>{a.saldoRestante === 0 ? 'Pagado' : 'Parcial'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Ingresa el monto para ver cómo se repartirá.</p>
      )}
      {distribucion.excedente > 0 && (
        <p role="alert" className="form-error">
          El abono supera el saldo pendiente del cliente en{' '}
          {formatearMoneda(distribucion.excedente)}.
        </p>
      )}
    </section>
  )
}
