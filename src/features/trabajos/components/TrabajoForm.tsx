import { MaterialTrabajoFields } from './MaterialTrabajoFields'
import { crearMaterialDraft } from '../materialDraft'
import { agregarMaterialesVistaPrevia, MAXIMO_CANTIDAD_MATERIAL } from '../calculoMaterialTrabajo'
import { ColonesInput } from '../../../shared/ui/ColonesInput'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Cliente } from '../../clientes/types'
import { Icon } from '../../../shared/ui/Icon'
import {
  calcularVistaPrevia,
  calcularVistaPreviaViajes,
  componerHoras,
  descomponerHoras,
  MAXIMO_HORAS,
  MAXIMO_VIAJES,
  tiposServicio,
  materialesDeTrabajo,
} from '../types'
import { fechaHoyCostaRica } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { MAXIMO_MONTO } from '../../../shared/constants/montos'
import type { Cuenta, GuardarTrabajo, TipoServicio, Trabajo, ModalidadCobro } from '../types'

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
  onPendingChange,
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
  onPendingChange?: (pending: boolean) => void
}) {
  const hoy = fechaHoyCostaRica()
  const horasIniciales = trabajo
    ? descomponerHoras(trabajo.cantidadHoras)
    : { horas: 0, minutos: 0 }
  const [codigo, setCodigo] = useState(trabajo?.codigoTrabajo ?? '')
  const [loadingCode, setLoadingCode] = useState(!trabajo)
  const [clienteId, setClienteId] = useState(trabajo?.clienteId ?? '')
  const [clienteElegido, setClienteElegido] = useState<Cliente | null>(null)
  const [tipoServicio, setTipoServicio] = useState<TipoServicio>(trabajo?.tipoServicio ?? 'BackHoe')
  const [fechaTrabajo, setFechaTrabajo] = useState(trabajo?.fechaTrabajo ?? hoy)
  const [horas, setHoras] = useState(String(horasIniciales.horas))
  const [minutos, setMinutos] = useState(String(horasIniciales.minutos))
  const [tarifa, setTarifa] = useState<string | null>(trabajo ? String(trabajo.tarifaPorHora) : '')
  const [modalidadCobro, setModalidadCobro] = useState<ModalidadCobro>(
    trabajo?.modalidadCobro ?? 'Hora',
  )
  const [viajes, setViajes] = useState(String(trabajo?.cantidadViajes ?? 1))
  const [precioViaje, setPrecioViaje] = useState<string | null>(
    trabajo?.tarifaPorViaje == null ? '' : String(trabajo.tarifaPorViaje),
  )
  const materialesIniciales = trabajo ? materialesDeTrabajo(trabajo) : []
  const [conMaterial, setConMaterial] = useState(materialesIniciales.length > 0)
  const [materiales, setMateriales] = useState(() =>
    materialesIniciales.length
      ? materialesIniciales.map(crearMaterialDraft)
      : [crearMaterialDraft()],
  )
  const tieneMaterial = tipoServicio === 'Vagoneta' && conMaterial
  const porViaje = tipoServicio === 'Vagoneta' && modalidadCobro === 'Viaje'
  const tarifaActiva = porViaje ? precioViaje : tarifa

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

  useEffect(() => {
    onPendingChange?.(isCreatingCuenta)
  }, [isCreatingCuenta, onPendingChange])

  const esEdicion = Boolean(trabajo)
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
      .finally(() => {
        if (active) setLoadingCode(false)
      })
    return () => {
      active = false
    }
  }, [trabajo, sugerirCodigo])

  const vistaPreviaTransporte = useMemo(() => {
    if (porViaje) return calcularVistaPreviaViajes(Number(viajes), Number(precioViaje), Number(iva))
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
      horasNum <= MAXIMO_HORAS
    if (!horasValidas || !(tarifaNum > 0) || !(ivaNum >= 0 && ivaNum <= 100)) return null
    return calcularVistaPrevia(componerHoras(horasNum, minutosNum), tarifaNum, ivaNum)
  }, [horas, minutos, tarifa, iva, porViaje, viajes, precioViaje])

  const vistaPreviaMaterial = useMemo(
    () =>
      tieneMaterial
        ? agregarMaterialesVistaPrevia(
            vistaPreviaTransporte,
            materiales.map((item) => ({
              cantidad: Number(item.cantidad),
              precioUnitario: Number(item.precio),
            })),
            Number(iva),
          )
        : null,
    [vistaPreviaTransporte, tieneMaterial, materiales, iva],
  )
  const vistaPrevia = tieneMaterial ? vistaPreviaMaterial : vistaPreviaTransporte

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving.current || creatingCuenta.current || isLoadingCatalogos || loadingCode) return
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
    if (porViaje) {
      if (!/^\d+$/.test(viajes) || Number(viajes) < 1 || Number(viajes) > MAXIMO_VIAJES)
        return setError('La cantidad de viajes debe ser un entero entre 1 y 999.999.')
    } else {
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
    }
    if (tarifaActiva === null)
      return setError(
        porViaje
          ? 'Revisa el precio por viaje: usa máximo dos decimales.'
          : 'Revisa la tarifa: usa un monto válido con máximo dos decimales.',
      )
    const tarifaNum = Number(tarifaActiva)
    if (!Number.isFinite(tarifaNum) || tarifaNum <= 0)
      return setError(
        porViaje
          ? 'El precio por viaje debe ser mayor que cero.'
          : 'La tarifa por hora debe ser mayor que cero.',
      )
    if (!/^\d+(?:\.\d{1,2})?$/.test((tarifaActiva ?? '').trim()))
      return setError(
        porViaje
          ? 'El precio por viaje admite como máximo dos decimales.'
          : 'La tarifa por hora admite como máximo dos decimales.',
      )
    if (tarifaNum > MAXIMO_MONTO)
      return setError(
        porViaje
          ? 'El precio por viaje no puede superar 9.999.999.999,99.'
          : 'La tarifa por hora no puede superar 9.999.999.999,99.',
      )
    const ivaTexto = iva.trim() || '0'
    const ivaNum = Number(ivaTexto)
    if (!Number.isFinite(ivaNum) || ivaNum < 0 || ivaNum > 100)
      return setError('El IVA debe estar entre 0 y 100.')
    if (!/^\d+(?:\.\d{1,2})?$/.test(ivaTexto))
      return setError('El IVA admite como máximo dos decimales.')
    if (tieneMaterial) {
      for (const [index, item] of materiales.entries()) {
        const etiqueta = `Material ${index + 1}`
        if (!item.nombre.trim() || item.nombre.trim().length > 150)
          return setError(`${etiqueta}: indica el nombre (máximo 150 caracteres).`)
        if (
          !/^\d+(?:\.\d{1,2})?$/.test(item.cantidad) ||
          Number(item.cantidad) <= 0 ||
          Number(item.cantidad) > MAXIMO_CANTIDAD_MATERIAL
        )
          return setError(`${etiqueta}: indica una cantidad positiva, con máximo dos decimales.`)
        if (
          item.precio === null ||
          !/^\d+(?:\.\d{1,2})?$/.test(item.precio) ||
          Number(item.precio) <= 0 ||
          Number(item.precio) > MAXIMO_MONTO
        )
          return setError(
            `${etiqueta}: indica un precio unitario positivo, con máximo dos decimales.`,
          )
      }
    }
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
        cantidadHoras: porViaje ? 0 : componerHoras(horasNum, minutosNum),
        tarifaPorHora: porViaje ? 0 : tarifaNum,
        modalidadCobro: porViaje ? 'Viaje' : 'Hora',
        cantidadViajes: porViaje ? Number(viajes) : null,
        tarifaPorViaje: porViaje ? tarifaNum : null,
        materiales: tieneMaterial
          ? materiales.map((item) => ({
              nombre: item.nombre.trim(),
              cantidad: Number(item.cantidad),
              precioUnitario: Number(item.precio),
            }))
          : [],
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
      {trabajo && (trabajo.montoAbonado > 0 || trabajo.tieneHistorialAbonos) && (
        <p className="form-notice">
          <Icon name="shield" size={16} />
          Este trabajo tiene pagos registrados. Puedes cambiar todos los datos: el servidor ajusta
          abonos, saldos y movimientos en una sola operación.
        </p>
      )}
      <fieldset disabled={isSaving || isCreatingCuenta}>
        <div className="trabajo-form-grid">
          <div className="field-group">
            <label htmlFor="trabajo-codigo">Código del trabajo *</label>
            <input
              id="trabajo-codigo"
              data-modal-autofocus
              name="codigoTrabajo"
              disabled={loadingCode}
              aria-busy={loadingCode}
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
              onChange={(event) => {
                const servicio = event.target.value as TipoServicio
                setTipoServicio(servicio)
                if (servicio !== 'Vagoneta') {
                  setModalidadCobro('Hora')
                  setConMaterial(false)
                }
              }}
              required
            >
              {tiposServicio.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </div>
          {tipoServicio === 'Vagoneta' && (
            <div className="field-group">
              <label htmlFor="trabajo-modalidad">Forma de cobro *</label>
              <select
                id="trabajo-modalidad"
                value={modalidadCobro}
                onChange={(event) => setModalidadCobro(event.target.value as ModalidadCobro)}
              >
                <option value="Hora">Por hora</option>
                <option value="Viaje">Por viaje</option>
              </select>
            </div>
          )}
          {porViaje ? (
            <div className="field-group">
              <label htmlFor="trabajo-viajes">Cantidad de viajes *</label>
              <input
                id="trabajo-viajes"
                name="cantidadViajes"
                type="number"
                inputMode="numeric"
                min="1"
                max={MAXIMO_VIAJES}
                step="1"
                value={viajes}
                onChange={(event) => setViajes(event.target.value)}
                required
              />
              <small>Indica la cantidad de viajes completos.</small>
            </div>
          ) : (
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
                  placeholder="0"
                  value={horas}
                  onChange={(event) => setHoras(event.target.value)}
                  aria-describedby="trabajo-duracion-ayuda"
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
                  placeholder="0"
                  value={minutos}
                  onChange={(event) => setMinutos(event.target.value)}
                  aria-describedby="trabajo-duracion-ayuda"
                />
                <span>min</span>
              </div>
              <small id="trabajo-duracion-ayuda">
                Puedes registrar solo minutos, dejando las horas en 0 o vacías. Minutos de 00 a 59;
                el cobro es proporcional a la tarifa por hora.
              </small>
            </div>
          )}
          <div className="field-group">
            <label htmlFor="trabajo-tarifa">
              {porViaje ? 'Precio por viaje *' : 'Tarifa por hora *'}
            </label>
            <ColonesInput
              id="trabajo-tarifa"
              name={porViaje ? 'tarifaPorViaje' : 'tarifaPorHora'}
              max={MAXIMO_MONTO}
              value={tarifaActiva}
              onValueChange={porViaje ? setPrecioViaje : setTarifa}
              required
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
          {tipoServicio === 'Vagoneta' && (
            <MaterialTrabajoFields
              enabled={conMaterial}
              materiales={materiales}
              onEnabled={setConMaterial}
              onChange={setMateriales}
            />
          )}
        </div>
      </fieldset>

      <div className="trabajo-preview" aria-live="polite">
        <span className="trabajo-preview-title">Vista previa del cálculo</span>
        {porViaje && (
          <p className="trabajo-formula">
            {tieneMaterial
              ? 'Transporte + materiales, más el IVA indicado.'
              : 'Cantidad de viajes × precio por viaje, más el IVA indicado.'}
          </p>
        )}
        <dl>
          {tieneMaterial && (
            <>
              <div>
                <dt>Transporte</dt>
                <dd>
                  {vistaPreviaTransporte ? formatearMoneda(vistaPreviaTransporte.subtotal) : '—'}
                </dd>
              </div>
              <div>
                <dt>Materiales</dt>
                <dd>
                  {vistaPreviaMaterial
                    ? formatearMoneda(vistaPreviaMaterial.subtotalMaterial)
                    : '—'}
                </dd>
              </div>
            </>
          )}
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

      <fieldset disabled={isSaving}>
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
          disabled={isSaving || isCreatingCuenta || isLoadingCatalogos || loadingCode}
        >
          {isSaving ? 'Guardando…' : trabajo ? 'Guardar cambios' : 'Registrar trabajo'}
        </button>
      </div>
    </form>
  )
}
