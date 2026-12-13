import { useCallback, useState, type FormEvent } from 'react'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useCuentasFinancieras } from '../features/finanzas/hooks/useCuentasFinancieras'
import { Modal } from '../shared/ui/Modal'
import { ActionButton } from '../shared/ui/ActionButton'
import { ColonesInput } from '../shared/ui/ColonesInput'
import { Paginacion } from '../shared/ui/Paginacion'
import { formatearFecha, formatearFechaHora } from '../shared/format/fechas'
import { formatearMoneda } from '../shared/format/colones'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { useRemoteData } from '../shared/hooks/useRemoteData'
import {
  crearSobre,
  eliminarSobre,
  listarMovimientosSobre,
  listarSobres,
  moverDineroSobre,
} from '../features/sobres/api'
import type { MovimientosSobrePage, Sobre } from '../features/sobres/types'
import './SobresPage.css'

type ModalMode = 'create' | 'movement' | 'history' | 'delete' | null

export function SobresPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const isAdmin = session?.user.rol === 'Admin'
  const accounts = useCuentasFinancieras(token)
  const load = useCallback((signal: AbortSignal) => listarSobres(token, signal), [token])
  const remote = useRemoteData(load)
  const [modal, setModal] = useState<ModalMode>(null)
  const [selected, setSelected] = useState<Sobre | null>(null)
  const [movementType, setMovementType] = useState<'depositos' | 'retiros'>('depositos')
  const [feedback, setFeedback] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!isAdmin) {
    return (
      <main className="dashboard-main" id="main-content" tabIndex={-1}>
        <h1>Sobres</h1>
        <p role="alert">Esta sección está disponible únicamente para administradores.</p>
      </main>
    )
  }

  const sobres = remote.data ?? []
  const total = sobres.reduce((sum, sobre) => sum + sobre.saldoActual, 0)
  const cuentasActivas = (accounts.data ?? []).filter((cuenta) => cuenta.activa)

  function open(
    mode: ModalMode,
    sobre: Sobre | null = null,
    tipo: 'depositos' | 'retiros' = 'depositos',
  ) {
    setSelected(sobre)
    setMovementType(tipo)
    setActionError('')
    setFeedback('')
    setModal(mode)
  }

  function close() {
    if (!busy) setModal(null)
  }

  async function refreshAfterAction(message: string) {
    await Promise.all([remote.reload(), accounts.reload()])
    setModal(null)
    setFeedback(message)
  }

  async function saveCreate(request: {
    nombre: string
    cuentaId: string
    montoInicial: number
    nota?: string
  }) {
    setBusy(true)
    setActionError('')
    try {
      await crearSobre(token, request)
      await refreshAfterAction('Sobre creado y dinero separado de la cuenta correctamente.')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'No se pudo crear el sobre.')
    } finally {
      setBusy(false)
    }
  }

  async function saveMovement(monto: number, nota?: string) {
    if (!selected) return
    setBusy(true)
    setActionError('')
    try {
      await moverDineroSobre(token, selected.id, movementType, monto, nota)
      await refreshAfterAction(
        movementType === 'depositos'
          ? 'Dinero agregado al sobre.'
          : 'Dinero retirado y devuelto a la cuenta.',
      )
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'No se pudo actualizar el sobre.')
    } finally {
      setBusy(false)
    }
  }

  async function confirmDelete() {
    if (!selected) return
    setBusy(true)
    setActionError('')
    try {
      await eliminarSobre(token, selected.id)
      await refreshAfterAction('Sobre eliminado. Su historial permanece conservado.')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'No se pudo eliminar el sobre.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PaginaFinanciera
      title="Sobres"
      description="Separa dinero dentro de una cuenta y controla cada reserva sin perder su historial."
      newLabel="Nuevo sobre"
      onNew={() => open('create')}
      notice={feedback}
    >
      <div className="sobres-summary" aria-label="Resumen de sobres">
        <div className="sobre-summary-card">
          <span>Sobres activos</span>
          <strong>{sobres.length}</strong>
        </div>
        <div className="sobre-summary-card">
          <span>Total reservado</span>
          <strong>{formatearMoneda(total)}</strong>
        </div>
      </div>

      <section className="gestion-card gestion-directory" aria-label="Listado de sobres">
        <div className="gestion-directory-overview">
          <p className="gestion-count" aria-live="polite">
            {remote.isLoading
              ? 'Actualizando sobres…'
              : `${sobres.length} ${sobres.length === 1 ? 'sobre activo' : 'sobres activos'}`}
          </p>
          <button className="button-secondary" onClick={remote.reload} disabled={remote.isLoading}>
            Actualizar listado
          </button>
        </div>
        {remote.isLoading ? (
          <p role="status">Cargando sobres…</p>
        ) : remote.error ? (
          <div role="alert">
            <p>{remote.error}</p>
            <button className="button-secondary" onClick={remote.reload}>
              Reintentar listado
            </button>
          </div>
        ) : sobres.length === 0 ? (
          <p className="gestion-empty">
            Todavía no tienes sobres activos. Crea el primero para separar dinero.
          </p>
        ) : (
          <div
            className="gestion-table-wrap sobres-table"
            tabIndex={0}
            role="region"
            aria-label="Tabla de sobres"
          >
            <table className="gestion-table">
              <caption className="sr-only">Sobres activos</caption>
              <thead>
                <tr>
                  <th>Sobre</th>
                  <th>Cuenta vinculada</th>
                  <th>Creado</th>
                  <th className="gestion-cell-money">Saldo disponible</th>
                  <th className="gestion-cell-actions">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {sobres.map((sobre) => (
                  <tr key={sobre.id}>
                    <td>
                      <strong>{sobre.nombre}</strong>
                    </td>
                    <td>{sobre.cuenta}</td>
                    <td>{formatearFecha(sobre.fechaCreacion)}</td>
                    <td className="gestion-cell-money">{formatearMoneda(sobre.saldoActual)}</td>
                    <td className="gestion-cell-actions">
                      <div className="sobre-row-actions">
                        <ActionButton icon="eye" onClick={() => open('history', sobre)}>
                          Historial
                        </ActionButton>
                        <ActionButton
                          tone="positive"
                          icon="incoming"
                          onClick={() => open('movement', sobre, 'depositos')}
                        >
                          Agregar
                        </ActionButton>
                        <ActionButton
                          tone="warning"
                          icon="outgoing"
                          onClick={() => open('movement', sobre, 'retiros')}
                        >
                          Retirar
                        </ActionButton>
                        {sobre.saldoActual === 0 && (
                          <ActionButton
                            tone="danger"
                            icon="trash"
                            onClick={() => open('delete', sobre)}
                          >
                            Eliminar
                          </ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modal === 'create' && (
        <Modal
          title="Nuevo sobre"
          description="El sobre quedará ligado permanentemente a la cuenta seleccionada."
          onClose={close}
          busy={busy}
          size="wide"
        >
          <SobreCreateForm
            accounts={cuentasActivas}
            busy={busy}
            error={actionError}
            onSave={saveCreate}
            onCancel={close}
          />
        </Modal>
      )}
      {modal === 'movement' && selected && (
        <Modal
          title={
            movementType === 'depositos' ? 'Agregar dinero al sobre' : 'Retirar dinero del sobre'
          }
          description={
            movementType === 'depositos'
              ? 'El monto se descuenta de la cuenta vinculada.'
              : 'El monto regresará a la cuenta vinculada.'
          }
          onClose={close}
          busy={busy}
          size="wide"
        >
          <SobreMovementForm
            sobre={selected}
            type={movementType}
            busy={busy}
            error={actionError}
            onSave={saveMovement}
            onCancel={close}
          />
        </Modal>
      )}
      {modal === 'history' && selected && (
        <Modal
          title={`Historial: ${selected.nombre}`}
          description={`Cuenta vinculada: ${selected.cuenta}`}
          onClose={close}
          size="wide"
        >
          <SobreHistory token={token} id={selected.id} />
          <div className="form-actions">
            <button className="button-secondary" onClick={close} data-modal-autofocus>
              Cerrar
            </button>
          </div>
        </Modal>
      )}
      {modal === 'delete' && selected && (
        <Modal
          title="Eliminar sobre"
          description="El historial se conserva para auditoría."
          onClose={close}
          busy={busy}
        >
          <div className="financiero-confirmacion">
            <p>
              ¿Quieres eliminar el sobre <strong>{selected.nombre}</strong>?
            </p>
            <p className="financiero-confirm-help">
              Esta acción solo está disponible porque el saldo es ₡0,00. El sobre dejará de aparecer
              en el listado activo.
            </p>
            {actionError && (
              <p className="form-error" role="alert">
                {actionError}
              </p>
            )}
            <div className="form-actions">
              <button className="button-secondary" onClick={close} disabled={busy}>
                Cancelar
              </button>
              <button
                className="financiero-button-danger"
                onClick={() => void confirmDelete()}
                disabled={busy}
              >
                {busy ? 'Eliminando…' : 'Sí, eliminar sobre'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </PaginaFinanciera>
  )
}

function SobreCreateForm({
  accounts,
  busy,
  error,
  onSave,
  onCancel,
}: {
  accounts: { id: string; nombreCuenta: string; saldoActual: number }[]
  busy: boolean
  error: string
  onSave: (request: {
    nombre: string
    cuentaId: string
    montoInicial: number
    nota?: string
  }) => Promise<void>
  onCancel: () => void
}) {
  const [nombre, setNombre] = useState('')
  const [cuentaId, setCuentaId] = useState(accounts[0]?.id ?? '')
  const [monto, setMonto] = useState<string | null>('')
  const [nota, setNota] = useState('')
  const [localError, setLocalError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    const amount = monto ? Number(monto) : 0
    if (!nombre.trim() || !cuentaId || !amount || !Number.isFinite(amount)) {
      setLocalError('Completa el nombre, la cuenta y un monto inicial válido.')
      return
    }
    setLocalError('')
    await onSave({
      nombre: nombre.trim(),
      cuentaId,
      montoInicial: amount,
      nota: nota.trim() || undefined,
    })
  }
  return (
    <form onSubmit={submit} noValidate>
      <div className="field-group">
        <label htmlFor="sobre-nombre">Nombre del sobre *</label>
        <input
          id="sobre-nombre"
          maxLength={100}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          disabled={busy}
          placeholder="Ej. Emergencias, Impuestos, Viaje"
          data-modal-autofocus
        />
      </div>
      <div className="field-group">
        <label htmlFor="sobre-cuenta">Cuenta vinculada *</label>
        <select
          id="sobre-cuenta"
          value={cuentaId}
          onChange={(e) => setCuentaId(e.target.value)}
          disabled={busy || !accounts.length}
        >
          <option value="">Selecciona una cuenta</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.nombreCuenta} · {formatearMoneda(account.saldoActual)}
            </option>
          ))}
        </select>
        <small className="sobre-form-note">
          La cuenta no podrá cambiarse después de crear el sobre.
        </small>
      </div>
      <div className="field-group">
        <label htmlFor="sobre-monto">Monto inicial *</label>
        <ColonesInput
          id="sobre-monto"
          value={monto}
          onValueChange={setMonto}
          min={0.01}
          disabled={busy}
          required
        />
      </div>
      <div className="field-group">
        <label htmlFor="sobre-nota">Nota (opcional)</label>
        <textarea
          id="sobre-nota"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          maxLength={300}
          rows={3}
          disabled={busy}
          placeholder="Motivo o meta de este sobre"
        />
      </div>
      {(localError || error) && (
        <p className="form-error" role="alert">
          {localError || error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="button-secondary" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button className="button-primary" disabled={busy || !accounts.length}>
          {busy ? 'Guardando…' : 'Crear sobre'}
        </button>
      </div>
    </form>
  )
}

function SobreMovementForm({
  sobre,
  type,
  busy,
  error,
  onSave,
  onCancel,
}: {
  sobre: Sobre
  type: 'depositos' | 'retiros'
  busy: boolean
  error: string
  onSave: (monto: number, nota?: string) => Promise<void>
  onCancel: () => void
}) {
  const [monto, setMonto] = useState<string | null>('')
  const [nota, setNota] = useState('')
  const [localError, setLocalError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    const amount = monto ? Number(monto) : 0
    if (!amount || !Number.isFinite(amount) || (type === 'retiros' && amount > sobre.saldoActual)) {
      setLocalError(
        type === 'retiros'
          ? 'El monto debe ser positivo y no superar el saldo del sobre.'
          : 'Ingresa un monto válido.',
      )
      return
    }
    setLocalError('')
    await onSave(amount, nota.trim() || undefined)
  }
  return (
    <form onSubmit={submit} noValidate>
      <p className="gestion-hint">
        Saldo actual: <strong>{formatearMoneda(sobre.saldoActual)}</strong>
      </p>
      <div className="field-group">
        <label htmlFor="sobre-movimiento-monto">Monto *</label>
        <ColonesInput
          id="sobre-movimiento-monto"
          value={monto}
          onValueChange={setMonto}
          min={0.01}
          max={type === 'retiros' ? sobre.saldoActual : undefined}
          disabled={busy}
          required
        />
      </div>
      <div className="field-group">
        <label htmlFor="sobre-movimiento-nota">Nota (opcional)</label>
        <textarea
          id="sobre-movimiento-nota"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          maxLength={300}
          rows={3}
          disabled={busy}
          placeholder="Ej. Aporte mensual"
          data-modal-autofocus
        />
      </div>
      {(localError || error) && (
        <p className="form-error" role="alert">
          {localError || error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="button-secondary" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button className="button-primary" disabled={busy}>
          {busy ? 'Procesando…' : type === 'depositos' ? 'Agregar dinero' : 'Retirar dinero'}
        </button>
      </div>
    </form>
  )
}

function SobreHistory({ token, id }: { token: string; id: string }) {
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) => listarMovimientosSobre(token, id, page, signal),
    [token, id, page],
  )
  const remote = useRemoteData<MovimientosSobrePage>(load)
  if (remote.isLoading) return <p role="status">Cargando historial…</p>
  if (remote.error)
    return (
      <div role="alert">
        <p>{remote.error}</p>
        <button className="button-secondary" onClick={remote.reload}>
          Reintentar
        </button>
      </div>
    )
  if (!remote.data) return null
  return (
    <>
      <div className="sobre-history-summary">
        <span>
          Saldo actual: <strong>{formatearMoneda(remote.data.sobre.saldoActual)}</strong>
        </span>
        <span>
          Depósitos: <strong>{formatearMoneda(remote.data.totalDepositos)}</strong>
        </span>
        <span>
          Retiros: <strong>{formatearMoneda(remote.data.totalRetiros)}</strong>
        </span>
      </div>
      {remote.data.items.length ? (
        <div className="gestion-table-wrap">
          <table className="gestion-table">
            <caption className="sr-only">Movimientos del sobre</caption>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Tipo</th>
                <th>Monto</th>
                <th>Saldo resultante</th>
                <th>Nota</th>
              </tr>
            </thead>
            <tbody>
              {remote.data.items.map((item) => (
                <tr key={item.id}>
                  <td>{formatearFechaHora(item.fechaMovimiento)}</td>
                  <td>{item.tipo === 'Deposito' ? 'Depósito' : 'Retiro'}</td>
                  <td
                    className={
                      item.tipo === 'Deposito' ? 'sobre-movement-in' : 'sobre-movement-out'
                    }
                  >
                    {item.tipo === 'Deposito' ? '+' : '-'}
                    {formatearMoneda(item.monto)}
                  </td>
                  <td>{formatearMoneda(item.saldoResultante)}</td>
                  <td>{item.nota || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="gestion-empty">No hay movimientos registrados.</p>
      )}
      <Paginacion page={remote.data.page} totalPages={remote.data.totalPages} onChange={setPage} />
    </>
  )
}
