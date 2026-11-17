import { useCallback, useRef, useState } from 'react'
import { useAuth } from '../features/auth/hooks/useAuth'
import { listarAbonos, registrarAbono, anularAbono } from '../features/abonos/api/abonosApi'
import { AbonoForm } from '../features/abonos/components/AbonoForm'
import { AbonoDetalle } from '../features/abonos/components/AbonoDetalle'
import type { Abono, RegistrarAbono, AbonosFilter } from '../features/abonos/types'
import { formatearFecha, formatearMoneda } from '../features/trabajos/types'
import { useRemoteData } from '../shared/hooks/useRemoteData'
import { Paginacion } from '../shared/ui/Paginacion'
import './FinanzasPage.css'

export function AbonosPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const [filter, setFilter] = useState<AbonosFilter>({
    search: '',
    estado: 'todos',
    fechaDesde: '',
    fechaHasta: '',
    page: 1,
  })
  const load = useCallback(
    (signal: AbortSignal) => listarAbonos(token, filter, signal),
    [token, filter],
  )
  const remote = useRemoteData(load, filter.search ? 250 : 0)
  const [selected, setSelected] = useState<Abono | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  function update(field: keyof AbonosFilter, value: string) {
    setFilter((current) => ({ ...current, [field]: value, page: 1 }))
  }
  async function save(data: RegistrarAbono) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    try {
      const result = await registrarAbono(token, data)
      setSelected(result)
      setNotice('Abono registrado. El trabajo y la cuenta se actualizaron.')
      remote.reload()
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  async function anular(motivo: string) {
    if (!selected || busy.current) return
    busy.current = true
    setPending(true)
    try {
      const result = await anularAbono(token, selected.id, motivo)
      setSelected(result)
      setNotice('Abono anulado. El saldo del trabajo y la cuenta se actualizaron.')
      remote.reload()
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  return (
    <main className="dashboard-main" id="main-content" tabIndex={-1}>
      <header className="gestion-heading">
        <div>
          <p className="eyebrow">COBROS DEL NEGOCIO</p>
          <h1>Abonos</h1>
          <p>Registra pagos y lleva el control de los saldos pendientes.</p>
        </div>
        <button
          className="button-primary"
          disabled={pending}
          onClick={() => {
            if (busy.current) return
            setSelected(null)
            setFormKey((v) => v + 1)
            setNotice('')
          }}
        >
          + Nuevo abono
        </button>
      </header>
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
      <div className="gestion-workspace">
        <section className="gestion-card" aria-label="Historial de abonos">
          <div className="gestion-toolbar">
            <input
              type="search"
              aria-label="Buscar abonos"
              placeholder="Trabajo, cliente, cuenta o nota"
              value={filter.search}
              maxLength={150}
              onChange={(e) => update('search', e.target.value)}
            />
            <select
              aria-label="Filtrar abonos por estado"
              value={filter.estado}
              onChange={(e) => update('estado', e.target.value)}
            >
              <option value="todos">Todos los abonos</option>
              <option value="vigentes">Registrados</option>
              <option value="anulados">Anulados</option>
            </select>
          </div>
          <div className="gestion-toolbar">
            <label>
              Desde
              <input
                type="date"
                value={filter.fechaDesde}
                onChange={(e) => update('fechaDesde', e.target.value)}
              />
            </label>
            <label>
              Hasta
              <input
                type="date"
                value={filter.fechaHasta}
                onChange={(e) => update('fechaHasta', e.target.value)}
              />
            </label>
            <button
              className="button-secondary"
              disabled={pending || remote.isLoading}
              onClick={remote.reload}
            >
              Actualizar abonos
            </button>
          </div>
          <div className="gestion-summary">
            Abonos vigentes de este filtro
            <strong>
              {remote.isLoading || remote.error
                ? '—'
                : formatearMoneda(remote.data?.totalVigente ?? 0)}
            </strong>
            <small>Los anulados se conservan en el historial y no suman a este total.</small>
          </div>
          {remote.isLoading ? (
            <p role="status">Cargando abonos…</p>
          ) : remote.error ? (
            <div role="alert">
              <p>{remote.error}</p>
              <button className="button-secondary" onClick={remote.reload}>
                Reintentar abonos
              </button>
            </div>
          ) : !remote.data?.items.length ? (
            <div className="gestion-empty">
              <h2>No hay abonos en este filtro</h2>
              <p>Registra el primer pago o cambia la búsqueda.</p>
            </div>
          ) : (
            <>
              <div className="gestion-table-wrap">
                <table className="gestion-table">
                  <caption className="sr-only">Historial de abonos registrados y anulados</caption>
                  <thead>
                    <tr>
                      <th>Trabajo y cliente</th>
                      <th>Fecha y cuenta</th>
                      <th>Monto</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {remote.data.items.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <button
                            className="text-button"
                            disabled={pending}
                            aria-label={`Ver abono ${a.codigoTrabajo} ${a.nombreCliente}`}
                            onClick={() => {
                              setSelected(a)
                              setNotice('')
                            }}
                          >
                            {a.codigoTrabajo}
                          </button>
                          <small>{a.nombreCliente}</small>
                        </td>
                        <td>
                          {formatearFecha(a.fechaAbono)}
                          <small>{a.nombreCuenta}</small>
                        </td>
                        <td>{formatearMoneda(a.montoAbono)}</td>
                        <td>
                          <span className={`gestion-badge ${a.anulado ? 'is-inactive' : ''}`}>
                            {a.anulado ? 'Anulado' : 'Registrado'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Paginacion
                page={remote.data.page}
                totalPages={remote.data.totalPages}
                disabled={pending}
                onChange={(page) => setFilter((current) => ({ ...current, page }))}
              />
            </>
          )}
        </section>
        <aside className="gestion-card" aria-label={selected ? 'Detalle del abono' : 'Nuevo abono'}>
          {selected ? (
            <AbonoDetalle
              key={selected.id}
              abono={selected}
              isAdmin={session?.user.rol === 'Admin'}
              pending={pending}
              onAnular={anular}
            />
          ) : (
            <AbonoForm
              key={formKey}
              token={token}
              pending={pending}
              onSave={save}
              isAdmin={session?.user.rol === 'Admin'}
            />
          )}
        </aside>
      </div>
    </main>
  )
}
