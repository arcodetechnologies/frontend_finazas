import { useCallback, useState } from 'react'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
import { formatearMoneda } from '../../../shared/format/colones'
import { Paginacion } from '../../../shared/ui/Paginacion'
import { obtenerClientesConSaldo } from '../api/clientesConSaldoApi'
import './ClientesConSaldo.css'

export function ClientesConSaldo({ token }: { token: string }) {
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) => obtenerClientesConSaldo(token, page, signal),
    [token, page],
  )
  const remote = useRemoteData(load)
  return (
    <section
      className="inicio-clientes-saldo"
      aria-labelledby="clientes-saldo-title"
      aria-busy={remote.isLoading}
    >
      <h2 id="clientes-saldo-title">Clientes con saldo pendiente</h2>
      <p className="summary-note">Saldo de trabajos pendientes y parciales, descontando abonos.</p>
      {remote.isLoading ? (
        <p role="status">Cargando clientes…</p>
      ) : remote.error ? (
        <p role="alert">
          {remote.error}{' '}
          <button type="button" className="text-button" onClick={remote.reload}>
            Reintentar
          </button>
        </p>
      ) : remote.data?.items.length ? (
        <table aria-label="Clientes con saldo pendiente">
          <thead>
            <tr>
              <th scope="col">Cliente</th>
              <th scope="col">Total por pagar</th>
            </tr>
          </thead>
          <tbody>
            {remote.data.items.map((cliente) => (
              <tr key={cliente.clienteId}>
                <td>{cliente.nombreCliente}</td>
                <td>{formatearMoneda(cliente.totalPendiente)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>
          {page === 1 ? 'No hay clientes con saldo pendiente.' : 'No hay clientes en esta página.'}
        </p>
      )}
      {remote.data && (remote.data.totalPages > 1 || page > 1) && (
        <Paginacion
          page={page}
          totalPages={remote.data.totalPages}
          onChange={setPage}
          disabled={remote.isLoading || !!remote.error}
        />
      )}
    </section>
  )
}
