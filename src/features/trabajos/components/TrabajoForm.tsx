import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Cliente } from '../../clientes/types'
import { Icon } from '../../../shared/ui/Icon'
import {
  calcularVistaPrevia,
  componerHoras,
  descomponerHoras,
  fechaHoyCostaRica,
  formatearMoneda,
  MAXIMO_HORAS,
  MAXIMO_MONTO,
  tiposServicio,
} from '../types'
import type { Cuenta, GuardarTrabajo, TipoServicio, Trabajo } from '../types'

const IVA_PREDETERMINADO = '0'

export function TrabajoForm({
  trabajo,
  clientes,
  cuentas,
  clientesTruncados,
  busquedaClientes,
  onBuscarClientes,
  isLoadingCatalogos,
  isAdmin,
  sugerirCodigo,
  onCrearCuenta,
  onSave,
  onCancel,
}: {
  trabajo?: Trabajo
  clientes: Cliente[]
  cuentas: Cuenta[]
  clientesTruncados: boolean
  busquedaClientes: string
  onBuscarClientes: (search: string) => void
  isLoadingCatalogos: boolean
  isAdmin: boolean
  sugerirCodigo: () => Promise<string>
  onCrearCuenta: (nombreCuenta: string) => Promise<Cuenta>
  onSave: (data: GuardarTrabajo) => Promise<void>
  onCancel?: () => void
}) {
  const hoy = fechaHoyCostaRica()
  const horasIniciales = trabajo
    ? descomponerHoras(trabajo.cantidadHoras)
    : { horas: 0, minutos: 0 }
  const [codigo, setCodigo] = useState(trabajo?.codigoTrabajo ?? '')
  const [clienteId, setClienteId] = useState(trabajo?.clienteId ?? '')
  const [clienteElegido, setClienteElegido] = useState<Cliente | null>(null)
  const [tipoServicio, setTipoServicio] = useState<TipoServicio>(trabajo?.tipoServicio ?? 'BackHoe')
  const [fechaTrabajo, setFechaTrabajo] = useState(trabajo?.fechaTrabajo ?? hoy)
  const [horas, setHoras] = useState(String(horasIniciales.horas))
  const [minutos, setMinutos] = useState(String(horasIniciales.minutos))
  const [tarifa, setTarifa] = useState(trabajo ? String(trabajo.tarifaPorHora) : '')
  const [iva, setIva] = useState(trabajo ? String(trabajo.porcentajeIva) : IVA_PREDETERMINADO)
  const [descripcion, setDescripcion] = useState(trabajo?.descripcion ?? '')
  const [pagadoInmediato, setPagadoInmediato] = useState(trabajo?.pagadoInmediato ?? false)
  const [cuentaId, setCuentaId] = useState(trabajo?.cuentaId ?? '')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [showCuentaForm, setShowCuentaForm] = useState(false)
  const [nuevaCuenta, setNuevaCuenta] = useState('')
  const [cuentaError, setCuentaError] = useState('')
  const [isCreatingCuenta, setIsCreatingCuenta] = useState(false)
  const codeTouched = useRef(Boolean(trabajo))
  const creatingCuenta = useRef(false)
  const saving = useRef(false)

  const esEdicion = Boolean(trabajo)
  const soloDescripcion = Boolean(
    trabajo &&
    (trabajo.tieneHistorialAbonos || trabajo.montoAbonado > 0 || trabajo.estado !== 'Pendiente'),
  )
  const clienteActual =
    clienteElegido?.id === clienteId
      ? clienteElegido
      : trabajo && clienteId === trabajo.clienteId
        ? { id: trabajo.clienteId, nombreCompleto: trabajo.nombreCliente }
        : null
  const cuentaActual =
    trabajo?.cuentaId && !cuentas.some((cuenta) => cuenta.id === trabajo.cuentaId)
      ? {
          id: trabajo.cuentaId,
          nombreCuenta: trabajo.nombreCuenta ?? 'Cuenta actual',
          saldoActual: 0,
          activa: false,
        }
      : null
  const cuentasDisponibles = cuentaActual ? [cuentaActual, ...cuentas] : cuentas
  const clientesDisponibles =
    clienteActual && !clientes.some((cliente) => cliente.id === clienteActual.id)
      ? [clienteActual, ...clientes]
      : clientes

  useEffect(() => {
    if (trabajo) return
    let active = true
    sugerirCodigo()
      .then((sugerido) => {
        if (active && !codeTouched.current) setCodigo(sugerido)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [trabajo, sugerirCodigo])

  const vistaPrevia = useMemo(() => {
    const horasNum = Number(horas)
    const minutosNum = Number(minutos)
    const tarifaNum = Number(tarifa)
    const ivaNum = Number(iva)
    const horasValidas =
      Number.isInteger(horasNum) &&
      horasNum >= 0 &&
      Number.isInteger(minutosNum) &&
      minutosNum >= 0 &&
      minutosNum <= 59 &&
      (horasNum > 0 || minutosNum > 0) &&
      horasNum <= MAXIMO_HORAS &&
      horas.trim() !== '' &&
      minutos.trim() !== ''
    if (!horasValidas || !(tarifaNum > 0) || !(ivaNum >= 0 && ivaNum <= 100)) return null
    return calcularVistaPrevia(componerHoras(horasNum, minutosNum), tarifaNum, ivaNum)
  }, [horas, minutos, tarifa, iva])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving.current || creatingCuenta.current || isLoadingCatalogos) return
    setError('')

    const codigoLimpio = codigo.trim().toUpperCase()
    if (!codigoLimpio) return setError('El código del trabajo es obligatorio.')
    if (codigoLimpio.length > 30 || !/^[A-Z0-9-]+$/.test(codigoLimpio))
      return setError('Usa solo letras, números o guiones en el código (máximo 30 caracteres).')
    if (!clienteId) return setError('Selecciona un cliente.')
    if (!fechaTrabajo) return setError('Selecciona la fecha del trabajo.')
    if (fechaTrabajo > hoy) return setError('La fecha del trabajo no puede estar en el futuro.')

    const horasNum = Number(horas)
    const minutosNum = Number(minutos)
    if (!horas.trim() || !minutos.trim())
      return setError('Completa las horas y los minutos del trabajo.')
    if (
      !Number.isInteger(horasNum) ||
      horasNum < 0 ||
      !Number.isInteger(minutosNum) ||
      minutosNum < 0 ||
      minutosNum > 59
    )
      return setError('Indica horas completas y minutos entre 00 y 59.')
    if (horasNum > MAXIMO_HORAS) return setError('Las horas no pueden superar 999.999.')
    if (horasNum === 0 && minutosNum === 0)
      return setError('El trabajo debe tener al menos un minuto de duración.')

    const tarifaNum = Number(tarifa)
    if (!Number.isFinite(tarifaNum) || tarifaNum <= 0)
      return setError('La tarifa por hora debe ser mayor que cero.')
    if (!/^\d+(?:\.\d{1,2})?$/.test(tarifa.trim()))
      return setError('La tarifa por hora admite como máximo dos decimales.')
    if (tarifaNum > MAXIMO_MONTO)
      return setError('La tarifa por hora no puede superar 9.999.999.999,99.')
    const ivaTexto = iva.trim() || '0'
    const ivaNum = Number(ivaTexto)
    if (!Number.isFinite(ivaNum) || ivaNum < 0 || ivaNum > 100)
      return setError('El IVA debe estar entre 0 y 100.')
    if (!/^\d+(?:\.\d{1,2})?$/.test(ivaTexto))
      return setError('El IVA admite como máximo dos decimales.')
    if (!vistaPrevia)
      return setError('El monto total debe ser mayor que cero y no puede superar 9.999.999.999,99.')
    if (descripcion.length > 500) return setError('La descripción no puede superar 500 caracteres.')
    if (pagadoInmediato && !cuentaId)
      return setError('Selecciona una cuenta para registrar el pago inmediato.')

    saving.current = true
    setIsSaving(true)
    try {
      await onSave({
        codigoTrabajo: codigoLimpio,
        clienteId,
        tipoServicio,
        fechaTrabajo,
        cantidadHoras: componerHoras(horasNum, minutosNum),
        tarifaPorHora: tarifaNum,
        porcentajeIva: ivaNum,
        descripcion: descripcion.trim() || null,
        pagadoInmediato,
        cuentaId: pagadoInmediato ? cuentaId : null,
      })
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'No se pudo guardar el trabajo.',
      )
    } finally {
      saving.current = false
      setIsSaving(false)
    }
  }

  async function handleCrearCuenta() {
    if (creatingCuenta.current) return
    const nombre = nuevaCuenta.trim()
    setCuentaError('')
    if (!nombre) {
      setCuentaError('Escribe el nombre de la cuenta.')
      return
    }
    creatingCuenta.current = true
    setIsCreatingCuenta(true)
    try {
      const cuenta = await onCrearCuenta(nombre)
      setCuentaId(cuenta.id)
      setNuevaCuenta('')
      setShowCuentaForm(false)
    } catch (requestError) {
      setCuentaError(
        requestError instanceof Error ? requestError.message : 'No se pudo crear la cuenta.',
      )
    } finally {
      creatingCuenta.current = false
      setIsCreatingCuenta(false)
    }
  }

  return (
    <form className="trabajo-form" onSubmit={handleSubmit} aria-busy={isSaving} noValidate>
      <p className="form-hint">
        Los campos con <span aria-label="asterisco">*</span> son obligatorios.
      </p>
      {soloDescripcion && (
        <p className="form-notice">
          <Icon name="shield" size={16} />
          Este trabajo ya tiene pagos registrados. Por seguridad, solo puedes editar la descripción.
        </p>
      )}
      <fieldset disabled={isSaving || isCreatingCuenta || soloDescripcion}>
        <div className="trabajo-form-grid">
          <div className="field-group">
            <label htmlFor="trabajo-codigo">Código del trabajo *</label>
            <input
              id="trabajo-codigo"
              name="codigoTrabajo"
              value={codigo}
              onChange={(event) => {
                codeTouched.current = true
                setCodigo(event.target.value.toUpperCase())
              }}
              maxLength={30}
              required
              autoComplete="off"
              placeholder="TRB-0001"
              aria-describedby="trabajo-codigo-hint"
            />
            <small id="trabajo-codigo-hint">
              Letras, números o guiones. Se guarda en mayúsculas.
            </small>
          </div>
          <div className="field-group">
            <label htmlFor="trabajo-fecha">Fecha del trabajo *</label>
            <input
              id="trabajo-fecha"
              name="fechaTrabajo"
              type="date"
              value={fechaTrabajo}
              max={hoy}
              onChange={(event) => setFechaTrabajo(event.target.value)}
              required
            />
          </div>
          <div className="field-group field-span">
            <label htmlFor="trabajo-buscar-cliente">
              Buscar cliente por nombre, teléfono o correo
            </label>
            <input
              id="trabajo-buscar-cliente"
              type="search"
              value={busquedaClientes}
              onChange={(event) => onBuscarClientes(event.target.value)}
              maxLength={150}
              placeholder="Busca entre todos los clientes activos"
            />
            <label htmlFor="trabajo-cliente">Cliente *</label>
            <select
              id="trabajo-cliente"
              name="clienteId"
              value={clienteId}
              onChange={(event) => {
                setClienteId(event.target.value)
                setClienteElegido(
                  clientes.find((cliente) => cliente.id === event.target.value) ?? null,
                )
              }}
              disabled={isLoadingCatalogos}
              required
            >
              <option value="">Selecciona un cliente</option>
              {clientesDisponibles.map((cliente) => (
                <option key={cliente.id} value={cliente.id}>
                  {cliente.nombreCompleto}
                  {'activo' in cliente
                    ? cliente.activo
                      ? ''
                      : ' (inactivo)'
                    : ' (cliente actual)'}
                </option>
              ))}
            </select>
            {clientesTruncados && (
              <small>
                Hay más de 100 coincidencias. Refina la búsqueda para encontrar el cliente.
              </small>
            )}
            {isLoadingCatalogos && <small role="status">Cargando clientes y cuentas…</small>}
          </div>
          <div className="field-group">
            <label htmlFor="trabajo-tipo">Tipo de servicio *</label>
            <select
              id="trabajo-tipo"
              name="tipoServicio"
              value={tipoServicio}
              onChange={(event) => setTipoServicio(event.target.value as TipoServicio)}
              required
            >
              {tiposServicio.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <span className="field-label">Duración *</span>
            <div className="trabajo-duracion">
              <label className="sr-only" htmlFor="trabajo-horas">
                Horas completas
              </label>
              <input
                id="trabajo-horas"
                name="horas"
                type="number"
                inputMode="numeric"
                min="0"
                max="999999"
                step="1"
                value={horas}
                onChange={(event) => setHoras(event.target.value)}
                required
              />
              <span>h</span>
              <label className="sr-only" htmlFor="trabajo-minutos">
                Minutos
              </label>
              <input
                id="trabajo-minutos"
                name="minutos"
                type="number"
                inputMode="numeric"
                min="0"
                max="59"
                step="1"
                value={minutos}
                onChange={(event) => setMinutos(event.target.value)}
                required
              />
              <span>min</span>
            </div>
            <small>Los minutos se guardan de 00 a 59, separados de las horas.</small>
          </div>
          <div className="field-group">
            <label htmlFor="trabajo-tarifa">Tarifa por hora *</label>
            <input
              id="trabajo-tarifa"
              name="tarifaPorHora"
              type="number"
              inputMode="decimal"
              min="0.01"
              max={MAXIMO_MONTO}
              step="0.01"
              value={tarifa}
              onChange={(event) => setTarifa(event.target.value)}
              required
              placeholder="0.00"
            />
          </div>
          <div className="field-group">
            <label htmlFor="trabajo-iva">IVA (%) </label>
            <input
              id="trabajo-iva"
              name="porcentajeIva"
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="0.01"
              value={iva}
              onChange={(event) => setIva(event.target.value)}
            />
          </div>
        </div>
      </fieldset>

      <div className="trabajo-preview" aria-live="polite">
        <span className="trabajo-preview-title">Vista previa del cálculo</span>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{vistaPrevia ? formatearMoneda(vistaPrevia.subtotal) : '—'}</dd>
          </div>
          <div>
            <dt>IVA</dt>
            <dd>{vistaPrevia ? formatearMoneda(vistaPrevia.montoIva) : '—'}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{vistaPrevia ? formatearMoneda(vistaPrevia.montoTotal) : '—'}</dd>
          </div>
        </dl>
        <small>El servidor confirma estos montos al guardar.</small>
      </div>

      <fieldset disabled={isSaving || soloDescripcion}>
        <div className="trabajo-payment">
          <label className="trabajo-check">
            <input
              type="checkbox"
              checked={pagadoInmediato}
              disabled={esEdicion || isCreatingCuenta}
              onChange={(event) => {
                const checked = event.target.checked
                setPagadoInmediato(checked)
                if (checked && !cuentaId && cuentasDisponibles.length === 1)
                  setCuentaId(cuentasDisponibles[0].id)
              }}
            />
            <span>
              Registrar pago inmediato
              <small>
                {esEdicion
                  ? 'El pago inmediato solo se define al crear el trabajo.'
                  : 'Crea el abono y actualiza la cuenta en la misma operación.'}
              </small>
            </span>
          </label>
          {pagadoInmediato && (
            <div className="field-group">
              <label htmlFor="trabajo-cuenta">Cuenta que recibe el pago *</label>
              <select
                id="trabajo-cuenta"
                name="cuentaId"
                value={cuentaId}
                onChange={(event) => setCuentaId(event.target.value)}
                disabled={isCreatingCuenta || isLoadingCatalogos}
                required
              >
                <option value="">Selecciona una cuenta</option>
                {cuentasDisponibles.map((cuenta) => (
                  <option key={cuenta.id} value={cuenta.id}>
                    {cuenta.nombreCuenta}
                    {cuenta.activa ? '' : ' (inactiva)'}
                  </option>
                ))}
              </select>
              {!cuentas.length && (
                <small>
                  {isAdmin
                    ? 'Aún no hay cuentas activas. Crea una aquí mismo.'
                    : 'Un administrador debe crear una cuenta activa antes de registrar pagos.'}
                </small>
              )}
              {isAdmin && (
                <div className="trabajo-cuenta-create">
                  {showCuentaForm ? (
                    <>
                      <label className="sr-only" htmlFor="trabajo-nueva-cuenta">
                        Nombre de la nueva cuenta
                      </label>
                      <input
                        id="trabajo-nueva-cuenta"
                        value={nuevaCuenta}
                        onChange={(event) => setNuevaCuenta(event.target.value)}
                        maxLength={100}
                        placeholder="Ej. Caja principal"
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            void handleCrearCuenta()
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="button-secondary"
                        disabled={isCreatingCuenta}
                        onClick={() => void handleCrearCuenta()}
                      >
                        {isCreatingCuenta ? 'Creando…' : 'Guardar cuenta'}
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        disabled={isCreatingCuenta}
                        onClick={() => {
                          setShowCuentaForm(false)
                          setCuentaError('')
                        }}
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setShowCuentaForm(true)}
                      disabled={isLoadingCatalogos}
                    >
                      + Crear una cuenta
                    </button>
                  )}
                </div>
              )}
              {cuentaError && (
                <p className="form-error" role="alert">
                  {cuentaError}
                </p>
              )}
            </div>
          )}
        </div>
      </fieldset>

      <fieldset disabled={isSaving}>
        <div className="field-group">
          <label htmlFor="trabajo-descripcion">
            Descripción <span>Opcional</span>
          </label>
          <textarea
            id="trabajo-descripcion"
            name="descripcion"
            value={descripcion}
            onChange={(event) => setDescripcion(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Detalle del servicio realizado"
          />
        </div>
      </fieldset>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        {onCancel && (
          <button
            className="button-secondary"
            type="button"
            onClick={onCancel}
            disabled={isSaving || isCreatingCuenta}
          >
            Cancelar
          </button>
        )}
        <button
          className="button-primary"
          type="submit"
          disabled={isSaving || isCreatingCuenta || isLoadingCatalogos}
        >
          {isSaving
            ? 'Guardando…'
            : soloDescripcion
              ? 'Guardar descripción'
              : trabajo
                ? 'Guardar cambios'
                : 'Registrar trabajo'}
        </button>
      </div>
    </form>
  )
}
