import { useCallback, useState } from 'react'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useRemoteData } from '../shared/hooks/useRemoteData'
import { obtenerActividad } from '../features/estadisticas/actividadApi'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { formatearFecha } from '../shared/format/fechas'
import { formatearMoneda } from '../shared/format/colones'
import { StatCards } from '../shared/ui/StatCards'
export function ActividadEconomicaPage() {
  const { session } = useAuth(),
    token = session?.accessToken ?? ''
  const [desde, setDesde] = useState(''),
    [hasta, setHasta] = useState('')
  const remote = useRemoteData(
    useCallback(
      (signal: AbortSignal) => obtenerActividad(token, desde, hasta, signal),
      [token, desde, hasta],
    ),
  )
  const x = remote.data
  return (
    <PaginaFinanciera
      title="Actividad económica"
      description="Ingresos, gastos y pagos de deuda del período, con el estado actual de tus compromisos."
    >
      <div className="gestion-toolbar">
        <label>
          Desde
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </label>
        <label>
          Hasta
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </label>
        <button className="button-secondary" disabled={remote.isLoading} onClick={remote.reload}>
          Actualizar actividad
        </button>
      </div>
      <StatCards
        label="Flujo del período"
        isLoading={remote.isLoading}
        error={remote.error}
        onRetry={remote.reload}
        items={[
          {
            label: 'Ingresos netos',
            value: formatearMoneda(x?.ingresos ?? 0),
            icon: 'incoming',
            tone: 'green',
          },
          {
            label: 'Gastos netos',
            value: formatearMoneda(x?.gastos ?? 0),
            icon: 'outgoing',
            tone: 'amber',
          },
          {
            label: 'Pagos de deuda',
            value: formatearMoneda(x?.pagosDeudas ?? 0),
            icon: 'wallet',
            tone: 'violet',
          },
          {
            label: 'Flujo neto',
            value: formatearMoneda(x?.flujoNeto ?? 0),
            icon: 'chart',
            tone: 'mint',
          },
        ]}
      />
      <StatCards
        label="Compromisos actuales"
        isLoading={remote.isLoading}
        error={remote.error}
        onRetry={remote.reload}
        items={[
          {
            label: 'Deudas por pagar',
            value: formatearMoneda(x?.deudasPorPagar ?? 0),
            icon: 'coins',
            tone: 'amber',
          },
          {
            label: 'Préstamos activos',
            value: formatearMoneda(x?.prestamosActivos ?? 0),
            icon: 'users',
            tone: 'mint',
          },
          {
            label: 'Tarjetas pendientes de pago',
            value: formatearMoneda(x?.consumosTarjetas ?? 0),
            icon: 'wallet',
            tone: 'violet',
          },
        ]}
      />
      {!remote.isLoading && !remote.error && x && (
        <>
          <p className="gestion-hint">
            Período: {formatearFecha(x.fechaDesde)} a {formatearFecha(x.fechaHasta)}. Las
            reversiones cuentan en la fecha de registro. Aperturas, traslados, préstamos y tarjetas
            no se suman a los ingresos ni gastos de caja.
          </p>
          <div className="gestion-workspace">
            <section className="gestion-card">
              <h2>Movimientos diarios</h2>
              <div
                className="gestion-table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Tabla de registros"
              >
                <table className="gestion-table">
                  <thead>
                    <tr>
                      <th>Día</th>
                      <th>Ingresos</th>
                      <th>Gastos</th>
                      <th>Pago de deudas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {x.dias.map((d) => (
                      <tr key={d.fecha}>
                        <td>{formatearFecha(d.fecha)}</td>
                        <td>{formatearMoneda(d.ingresos)}</td>
                        <td>{formatearMoneda(d.gastos)}</td>
                        <td>{formatearMoneda(d.pagosDeudas)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!x.dias.length && <p className="gestion-empty">No hay movimientos en el período.</p>}
            </section>
            <section className="gestion-card">
              <h2>Saldos actuales por cuenta</h2>
              <div className="gestion-accounts">
                {x.cuentas.map((c) => (
                  <div className="gestion-account" key={c.id}>
                    <span>
                      {c.nombreCuenta}
                      <small>{c.activa ? 'Activa' : 'Inactiva'}</small>
                    </span>
                    <strong>{formatearMoneda(c.saldoActual)}</strong>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </PaginaFinanciera>
  )
}
