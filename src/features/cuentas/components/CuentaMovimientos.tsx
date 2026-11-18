import { useCallback, useState } from 'react'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
import { Paginacion } from '../../../shared/ui/Paginacion'
import { formatearFechaHora } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { listarMovimientos } from '../api/cuentasApi'

export function CuentaMovimientos({
  token,
  id,
  revision,
}: {
  token: string
  id: string
  revision: number
}) {
  const [page, setPage] = useState(1)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const load = useCallback(
    (signal: AbortSignal) => {
      void revision
      return listarMovimientos(token, id, page, desde, hasta, signal)
    },
    [token, id, page, desde, hasta, revision],
  )
  const remote = useRemoteData(load)
  return (
    <section aria-labelledby="cuenta-movimientos-title">
      <h2 id="cuenta-movimientos-title">Movimientos de la cuenta</h2>
      <div className="gestion-toolbar">
        <label>
          Desde
          <input
            type="date"
            value={desde}
            onChange={(e) => {
              setDesde(e.target.value)
              setPage(1)
            }}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            value={hasta}
            onChange={(e) => {
              setHasta(e.target.value)
              setPage(1)
            }}
          />
        </label>
      </div>
      {remote.isLoading ? (
        <p role="status">Cargando movimientos…</p>
      ) : remote.error ? (
        <div role="alert">
          <p>{remote.error}</p>
          <button className="button-secondary" onClick={remote.reload}>
            Reintentar movimientos
          </button>
        </div>
      ) : (
        remote.data && (
          <>
            <p className="gestion-hint">
              Entradas del filtro: {formatearMoneda(remote.data.totalEntradas)} · Salidas:{' '}
              {formatearMoneda(remote.data.totalSalidas)}
            </p>
            {remote.data.items.length ? (
              <div className="gestion-table-wrap">
                <table className="gestion-table">
                  <caption className="sr-only">Historial de movimientos de la cuenta</caption>
                  <thead>
                    <tr>
                      <th>Fecha y concepto</th>
                      <th>Monto</th>
                      <th>Saldo resultante</th>
                    </tr>
                  </thead>
                  <tbody>
                    {remote.data.items.map((m) => (
                      <tr key={m.id}>
                        <td>
                          {formatearFechaHora(m.fechaMovimiento)}
                          <small>
                            {m.referenciaTipo === 'SaldoInicial'
                              ? 'Saldo inicial'
                              : m.referenciaTipo === 'ReversionAbono'
                                ? 'Anulación de abono'
                                : m.tipo === 'Abono'
                                  ? 'Abono recibido'
                                  : m.tipo}
                          </small>
                          <small>{m.descripcion}</small>
                        </td>
                        <td className={m.monto < 0 ? 'gestion-amount-out' : 'gestion-amount-in'}>
                          {formatearMoneda(m.monto)}
                        </td>
                        <td>{formatearMoneda(m.saldoResultante)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="gestion-empty">No hay movimientos en este periodo.</p>
            )}
            <Paginacion
              page={remote.data.page}
              totalPages={remote.data.totalPages}
              onChange={setPage}
            />
          </>
        )
      )}
    </section>
  )
}
