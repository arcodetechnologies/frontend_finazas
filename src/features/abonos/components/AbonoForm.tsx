import { ColonesInput } from '../../../shared/ui/ColonesInput'
import { Modal } from '../../../shared/ui/Modal'
import { useCallback, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../../shared/api/httpClient'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
import { crearCuenta, listarCuentas } from '../../cuentas/api/cuentasApi'
import { CuentaForm } from '../../cuentas/components/CuentaForm'
import type { Cuenta } from '../../cuentas/types'
import { fechaHoyCostaRica } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { MAXIMO_MONTO } from '../../../shared/constants/montos'
import type { Trabajo } from '../../trabajos/types'
import { buscarTrabajosPendientes, consultarDistribucionCliente } from '../api/abonosApi'
import type { RegistrarAbono, RegistrarAbonoCliente } from '../types'
import { ClienteSelect } from '../../finanzas/components/ClienteSelect'
import { DistribucionAbonoCliente } from './DistribucionAbonoCliente'

export function AbonoForm({
  token,
  onSave,
  onSaveCliente,
  onCancel,
  pending,
  isAdmin = false,
}: {
  token: string
  onSave: (data: RegistrarAbono) => Promise<void>
  onSaveCliente?: (data: RegistrarAbonoCliente) => Promise<void>
  pending: boolean
  isAdmin?: boolean
  onCancel?: () => void
}) {
  const [modalidad, setModalidad] = useState<'trabajo' | 'cliente'>('trabajo')
  const [clienteId, setClienteId] = useState('')
  const porCliente = modalidad === 'cliente'
  const [search, setSearch] = useState('')
  const loadWorks = useCallback(
    (signal: AbortSignal) =>
      porCliente ? Promise.resolve(null) : buscarTrabajosPendientes(token, search, signal),
    [token, search, porCliente],
  )
  const works = useRemoteData(loadWorks, search ? 250 : 0)
  const loadAccounts = useCallback(
    (signal: AbortSignal) => listarCuentas(token, { activa: true, signal }),
    [token],
  )
  const accounts = useRemoteData(loadAccounts)
  const [selected, setSelected] = useState<Trabajo | null>(null)
  const [cuentaId, setCuentaId] = useState('')
  const [fecha, setFecha] = useState(fechaHoyCostaRica)
  const [monto, setMonto] = useState<string | null>('')
  const montoValido =
    /^\d+(?:\.\d{1,2})?$/.test((monto ?? '').trim()) &&
    Number(monto) > 0 &&
    Number(monto) <= MAXIMO_MONTO
  const montoDistribucion = montoValido ? Number(monto) : 0
  const distribucion = useRemoteData(
    useCallback(
      (signal: AbortSignal) =>
        porCliente && clienteId
          ? consultarDistribucionCliente(token, clienteId, montoDistribucion, signal)
          : Promise.resolve(null),
      [token, porCliente, clienteId, montoDistribucion],
    ),
    porCliente && clienteId ? 250 : 0,
  )
  const resumenCliente = distribucion.data?.clienteId === clienteId ? distribucion.data : null
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [showCuenta, setShowCuenta] = useState(false)
  const [creatingCuenta, setCreatingCuenta] = useState(false)
  const [createdCuenta, setCreatedCuenta] = useState<Cuenta | null>(null)
  const operation = useRef({ signature: '', id: '' })
  const saving = useRef(false)
  const options = works.data?.items ?? []
  const current = options.find((t) => t.id === selected?.id) ?? selected
  const saldoDisponible = porCliente ? resumenCliente?.saldoPendiente : current?.saldoPendiente
  const available =
    current && !options.some((t) => t.id === current.id) ? [current, ...options] : options
  const accountOptions =
    createdCuenta && !accounts.data?.some((c) => c.id === createdCuenta.id)
      ? [createdCuenta, ...(accounts.data ?? [])]
      : (accounts.data ?? [])
  async function createAccount(nombre: string, montoInicial?: number) {
    if (creatingCuenta) return
    setCreatingCuenta(true)
    try {
      const cuenta = await crearCuenta(token, nombre, montoInicial)
      setCreatedCuenta(cuenta)
      setCuentaId(cuenta.id)
      accounts.reload()
      setShowCuenta(false)
    } finally {
      setCreatingCuenta(false)
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending || saving.current) return
    setError('')
    if (porCliente ? !clienteId : !current)
      return setError(
        porCliente
          ? 'Selecciona el cliente que realiza el abono.'
          : 'Selecciona el trabajo que recibe el abono.',
      )
    if (porCliente && (distribucion.isLoading || distribucion.error || !resumenCliente))
      return setError('Consulta la distribución del abono antes de guardarlo.')
    if (!cuentaId) return setError('Selecciona una cuenta activa.')
    if (!fecha || fecha > fechaHoyCostaRica())
      return setError('Selecciona una fecha válida, sin días futuros.')
    if (
      !/^\d+(?:\.\d{1,2})?$/.test((monto ?? '').trim()) ||
      Number(monto) <= 0 ||
      Number(monto) > MAXIMO_MONTO
    )
      return setError(
        'El monto debe ser mayor que cero, con máximo dos decimales y hasta 9.999.999.999,99.',
      )
    if (Math.round(Number(monto) * 100) > Math.round((saldoDisponible ?? 0) * 100))
      return setError(
        porCliente
          ? 'El abono no puede superar el saldo pendiente del cliente.'
          : 'El abono no puede superar el saldo pendiente del trabajo.',
      )
    if (nota.length > 500) return setError('La nota no puede superar 500 caracteres.')
    const data = {
      clienteId: porCliente ? clienteId : current!.clienteId,
      cuentaId,
      fechaAbono: fecha,
      montoAbono: Number(monto),
      nota: nota.trim() || null,
    }
    const signature = JSON.stringify({ ...data, trabajoId: porCliente ? null : current!.id })
    if (operation.current.signature !== signature)
      operation.current = { signature, id: crypto.randomUUID() }
    saving.current = true
    try {
      if (porCliente && onSaveCliente)
        await onSaveCliente({ ...data, operacionId: operation.current.id })
      else await onSave({ ...data, trabajoId: current!.id, operacionId: operation.current.id })
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo registrar el pago.')
      if (error instanceof ApiError && error.status === 409) {
        if (porCliente) distribucion.reload()
        else {
          setSelected(null)
          works.reload()
        }
      }
    } finally {
      saving.current = false
    }
  }
  return (
    <>
      <form className="abono-form" onSubmit={submit} aria-busy={pending} noValidate>
        <fieldset disabled={pending}>
          {onSaveCliente && (
            <div className="field-group">
              <label htmlFor="abono-modalidad">Aplicar abono a</label>
              <select
                id="abono-modalidad"
                value={modalidad}
                onChange={(e) => {
                  setModalidad(e.target.value as 'trabajo' | 'cliente')
                  setSelected(null)
                  setMonto('')
                  setError('')
                }}
              >
                <option value="trabajo">Un trabajo específico</option>
                <option value="cliente">Varios trabajos de un cliente</option>
              </select>
            </div>
          )}
          {porCliente ? (
            <ClienteSelect
              token={token}
              value={clienteId}
              onChange={(id) => {
                setClienteId(id)
                setMonto('')
                setError('')
              }}
              required
              idPrefix="abono-"
            />
          ) : (
            <>
              <div className="field-group">
                <label htmlFor="abono-buscar">Buscar trabajo por código o cliente</label>
                <input
                  id="abono-buscar"
                  type="search"
                  value={search}
                  maxLength={150}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ej. TRB-0001 o nombre del cliente"
                  data-modal-autofocus
                />
              </div>
              {works.error && (
                <div role="alert">
                  <p className="form-error">{works.error}</p>
                  <button type="button" className="button-secondary" onClick={works.reload}>
                    Reintentar trabajos
                  </button>
                </div>
              )}
              <div className="field-group">
                <label htmlFor="abono-trabajo">Trabajo pendiente *</label>
                <select
                  id="abono-trabajo"
                  value={selected?.id ?? ''}
                  disabled={works.isLoading}
                  onChange={(e) =>
                    setSelected(available.find((t) => t.id === e.target.value) ?? null)
                  }
                  required
                >
                  <option value="">Selecciona un trabajo</option>
                  {available.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.codigoTrabajo} · {t.nombreCliente} · {formatearMoneda(t.saldoPendiente)}
                    </option>
                  ))}
                </select>
                {works.isLoading ? (
                  <small role="status">Buscando trabajos pendientes…</small>
                ) : !works.error && !options.length ? (
                  <small>No hay trabajos con saldo pendiente para esta búsqueda.</small>
                ) : null}
                {(works.data?.totalCount ?? 0) > 20 && (
                  <small>
                    Hay más coincidencias. Refina la búsqueda para encontrar el trabajo.
                  </small>
                )}
              </div>
            </>
          )}
          {saldoDisponible !== undefined && (
            <div className="gestion-summary">
              Saldo pendiente de{' '}
              {porCliente ? resumenCliente?.nombreCliente : current?.nombreCliente}
              <strong>{formatearMoneda(saldoDisponible)}</strong>
              {porCliente && (
                <small>{resumenCliente?.trabajosPendientes} trabajos con saldo pendiente.</small>
              )}
            </div>
          )}
          <div className="field-group">
            <label htmlFor="abono-cuenta">Cuenta que recibe el abono *</label>
            <select
              id="abono-cuenta"
              value={cuentaId}
              disabled={accounts.isLoading}
              onChange={(e) => setCuentaId(e.target.value)}
              required
            >
              <option value="">Selecciona una cuenta activa</option>
              {accountOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombreCuenta}
                </option>
              ))}
            </select>
            {!accounts.isLoading && !accounts.error && !accounts.data?.length && (
              <small>
                Crea una cuenta activa en Cuentas y cajas o solicita ayuda a la persona
                administradora.
              </small>
            )}
            {isAdmin && (
              <button
                id="abono-crear-cuenta"
                type="button"
                className="text-button abono-create-account"
                onClick={() => setShowCuenta(true)}
              >
                + Crear cuenta desde este abono
              </button>
            )}
          </div>
          {accounts.error && (
            <div role="alert">
              <p className="form-error">{accounts.error}</p>
              <button type="button" className="button-secondary" onClick={accounts.reload}>
                Reintentar cuentas
              </button>
            </div>
          )}
          <div className="abono-amount-row">
            <div className="field-group">
              <label htmlFor="abono-fecha">Fecha del abono *</label>
              <input
                id="abono-fecha"
                type="date"
                value={fecha}
                max={fechaHoyCostaRica()}
                onChange={(e) => setFecha(e.target.value)}
                required
              />
            </div>
            <div className="field-group">
              <label htmlFor="abono-monto">Monto del abono *</label>
              <ColonesInput
                id="abono-monto"
                value={monto}
                max={Math.min(saldoDisponible ?? MAXIMO_MONTO, MAXIMO_MONTO)}
                onValueChange={setMonto}
                required
              />
              {saldoDisponible !== undefined &&
                saldoDisponible > 0 &&
                saldoDisponible <= MAXIMO_MONTO && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setMonto(saldoDisponible.toFixed(2))}
                  >
                    Pagar saldo completo
                  </button>
                )}
            </div>
          </div>
          <div className="field-group">
            <label htmlFor="abono-nota">
              Nota o comprobante <span>Opcional</span>
            </label>
            <textarea
              id="abono-nota"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              maxLength={500}
              rows={3}
            />
          </div>
        </fieldset>
        {porCliente &&
          clienteId &&
          (distribucion.isLoading ? (
            <p role="status">Calculando distribución…</p>
          ) : distribucion.error ? (
            <div role="alert">
              <p className="form-error">{distribucion.error}</p>
              <button type="button" className="button-secondary" onClick={distribucion.reload}>
                Reintentar distribución
              </button>
            </div>
          ) : (
            resumenCliente && <DistribucionAbonoCliente distribucion={resumenCliente} />
          ))}
        {saldoDisponible !== undefined &&
          /^\d+(?:\.\d{1,2})?$/.test((monto ?? '').trim()) &&
          Number(monto) > 0 &&
          Number(monto) <= saldoDisponible && (
            <div className="abono-payment-summary">
              <div>
                <span>Pago a registrar</span>
                <strong>{formatearMoneda(Number(monto))}</strong>
              </div>
              <div>
                <span>Saldo después del pago</span>
                <strong>
                  {formatearMoneda(Math.round((saldoDisponible - Number(monto)) * 100) / 100)}
                </strong>
              </div>
            </div>
          )}
        <p className="gestion-hint">
          El pago reduce los saldos de los trabajos y aumenta el saldo de la cuenta. Verifica el
          monto antes de confirmar.
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          {onCancel && (
            <button
              type="button"
              className="button-secondary"
              onClick={onCancel}
              disabled={pending}
            >
              Cancelar
            </button>
          )}
          <button
            className="button-primary"
            disabled={
              pending ||
              accounts.isLoading ||
              (porCliente ? distribucion.isLoading : works.isLoading)
            }
          >
            {pending ? 'Registrando…' : 'Registrar abono'}
          </button>
        </div>
      </form>
      {showCuenta && (
        <Modal
          title="Crear cuenta sin salir del abono"
          description="La cuenta quedará activa y disponible para este pago."
          busy={creatingCuenta}
          onClose={() => {
            if (!creatingCuenta) setShowCuenta(false)
          }}
          returnFocusId="abono-crear-cuenta"
        >
          <CuentaForm
            pending={creatingCuenta}
            onSave={createAccount}
            onCancel={() => setShowCuenta(false)}
          />
        </Modal>
      )}
    </>
  )
}
