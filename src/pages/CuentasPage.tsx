import { useCallback, useRef, useState } from 'react'
import { useAuth } from '../features/auth/hooks/useAuth'
import {
  listarCuentas,
  guardarCuenta,
  cambiarEstadoCuenta,
} from '../features/cuentas/api/cuentasApi'
import { CuentaForm } from '../features/cuentas/components/CuentaForm'
import { CuentaMovimientos } from '../features/cuentas/components/CuentaMovimientos'
import { formatearMoneda } from '../features/trabajos/types'
import { useRemoteData } from '../shared/hooks/useRemoteData'
import './FinanzasPage.css'

export function CuentasPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const isAdmin = session?.user.rol === 'Admin'
  const load = useCallback((signal: AbortSignal) => listarCuentas(token, { signal }), [token])
  const remote = useRemoteData(load)
  const [search, setSearch] = useState('')
  const [estado, setEstado] = useState('activas')
  const [selectedId, setSelectedId] = useState('')
  const [mode, setMode] = useState<'view' | 'create' | 'edit'>('view')
  const [pending, setPending] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const busy = useRef(false)
  const cuentas = remote.data ?? []
  const selected = cuentas.find((c) => c.id === selectedId)
  const items = cuentas.filter(
    (c) =>
      (estado === 'todas' || c.activa === (estado === 'activas')) &&
      c.nombreCuenta.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  )
  async function save(nombre: string, montoInicial?: number) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    try {
      const result = await guardarCuenta(
        token,
        nombre,
        mode === 'edit' ? selectedId : undefined,
        montoInicial,
      )
      setSelectedId(result.id)
      setMode('view')
      setNotice(mode === 'edit' ? 'Nombre de cuenta actualizado.' : 'Cuenta creada correctamente.')
      remote.reload()
      setRevision((v) => v + 1)
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  async function toggle() {
    if (!selected || busy.current) return
    busy.current = true
    setPending(true)
    setError('')
    try {
      await cambiarEstadoCuenta(token, selected.id, !selected.activa)
      setConfirm(false)
      setNotice(
        selected.activa ? 'Cuenta desactivada. Su historial se conserva.' : 'Cuenta activada.',
      )
      remote.reload()
      setRevision((v) => v + 1)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo cambiar el estado.')
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  return (
    <main className="dashboard-main" id="main-content" tabIndex={-1}>
      <header className="gestion-heading">
        <div>
          <p className="eyebrow">DINERO DEL NEGOCIO</p>
          <h1>Cuentas y cajas</h1>
          <p>Conoce el saldo y el historial de cada medio de pago.</p>
        </div>
        {isAdmin && (
          <button
            className="button-primary"
            disabled={pending}
            onClick={() => {
              if (busy.current) return
              setMode('create')
              setSelectedId('')
              setNotice('')
              setError('')
            }}
          >
            + Nueva cuenta
          </button>
        )}
      </header>
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
      <div className="gestion-workspace">
        <section className="gestion-card" aria-label="Directorio de cuentas">
          <div className="gestion-summary">
            Saldo de cuentas activas
            <strong>
              {remote.isLoading || remote.error
                ? '—'
                : formatearMoneda(
                    cuentas.filter((c) => c.activa).reduce((sum, c) => sum + c.saldoActual, 0),
                  )}
            </strong>
            <small>Los saldos se actualizan al registrar o anular pagos.</small>
          </div>
          <div className="gestion-toolbar">
            <input
              type="search"
              aria-label="Buscar cuentas"
              placeholder="Buscar cuenta o caja"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              maxLength={100}
            />
            <select
              aria-label="Filtrar cuentas por estado"
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
            >
              <option value="activas">Activas</option>
              <option value="inactivas">Inactivas</option>
              <option value="todas">Todas</option>
            </select>
            <button
              className="button-secondary"
              onClick={remote.reload}
              disabled={pending || remote.isLoading}
            >
              Actualizar cuentas
            </button>
          </div>
          {remote.isLoading ? (
            <p role="status">Cargando cuentas…</p>
          ) : remote.error ? (
            <div role="alert">
              <p>{remote.error}</p>
              <button className="button-secondary" onClick={remote.reload}>
                Reintentar cuentas
              </button>
            </div>
          ) : items.length ? (
            <div className="gestion-accounts">
              {items.map((c) => (
                <button
                  key={c.id}
                  className="gestion-account"
                  aria-label={`Ver cuenta ${c.nombreCuenta}`}
                  aria-pressed={selectedId === c.id}
                  disabled={pending}
                  onClick={() => {
                    setSelectedId(c.id)
                    setMode('view')
                    setConfirm(false)
                    setError('')
                  }}
                >
                  <span>
                    <strong>{c.nombreCuenta}</strong>
                    <small>{c.activa ? 'Activa' : 'Inactiva'}</small>
                  </span>
                  <strong>{formatearMoneda(c.saldoActual)}</strong>
                </button>
              ))}
            </div>
          ) : (
            <p className="gestion-empty">
              No hay cuentas que coincidan.{' '}
              {isAdmin
                ? 'Crea una cuenta para empezar.'
                : 'Solicita una cuenta a la persona administradora.'}
            </p>
          )}
        </section>
        <aside className="gestion-card" aria-label="Detalle de cuenta">
          {mode !== 'view' && isAdmin ? (
            <CuentaForm
              key={mode + selectedId}
              cuenta={mode === 'edit' ? selected : undefined}
              pending={pending}
              onSave={save}
              onCancel={() => setMode('view')}
            />
          ) : selected ? (
            <>
              <h2>{selected.nombreCuenta}</h2>
              <span className={`gestion-badge ${selected.activa ? '' : 'is-inactive'}`}>
                {selected.activa ? 'Activa' : 'Inactiva'}
              </span>
              <div className="gestion-summary">
                Saldo actual<strong>{formatearMoneda(selected.saldoActual)}</strong>
              </div>
              {isAdmin && (
                <div className="gestion-account-actions">
                  <button
                    className="button-secondary"
                    disabled={pending}
                    onClick={() => setMode('edit')}
                  >
                    Renombrar cuenta
                  </button>
                  <button
                    className="button-secondary"
                    disabled={pending}
                    onClick={() => {
                      setConfirm(true)
                      setError('')
                    }}
                  >
                    {selected.activa ? 'Desactivar cuenta' : 'Activar cuenta'}
                  </button>
                </div>
              )}
              {confirm && (
                <div className="gestion-confirm">
                  <p>
                    {selected.activa
                      ? 'La cuenta dejará de recibir nuevos pagos. Sus movimientos e historial se conservarán.'
                      : 'La cuenta volverá a estar disponible para recibir pagos.'}
                  </p>
                  {error && (
                    <p className="form-error" role="alert">
                      {error}
                    </p>
                  )}
                  <div className="form-actions">
                    <button
                      className="button-secondary"
                      disabled={pending}
                      onClick={() => setConfirm(false)}
                    >
                      Cancelar
                    </button>
                    <button
                      className="button-primary"
                      disabled={pending}
                      onClick={() => void toggle()}
                    >
                      {pending ? 'Guardando…' : 'Confirmar estado'}
                    </button>
                  </div>
                </div>
              )}
              <CuentaMovimientos
                key={selected.id}
                token={token}
                id={selected.id}
                revision={revision}
              />
            </>
          ) : (
            <div className="gestion-empty">
              <h2>Tu dinero, en orden</h2>
              <p>Selecciona una cuenta para consultar sus movimientos.</p>
            </div>
          )}
        </aside>
      </div>
    </main>
  )
}
