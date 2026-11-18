import { formatearColones, MAXIMO_MONTO_COLONES } from '../../shared/format/colones'
export const tiposServicio = ['BackHoe', 'Vagoneta'] as const
export type TipoServicio = (typeof tiposServicio)[number]
export type ModalidadCobro = 'Hora' | 'Viaje'

export const estadosTrabajo = ['Pendiente', 'Parcial', 'Pagado', 'Anulado'] as const
export type EstadoTrabajo = (typeof estadosTrabajo)[number]

export type { Cuenta } from '../cuentas/types'
export { isCuenta } from '../cuentas/types'

export interface MaterialTrabajo {
  nombre: string
  cantidad: number
  precioUnitario: number
  importe: number
}

export interface Trabajo {
  id: string
  codigoTrabajo: string
  clienteId: string
  nombreCliente: string
  cuentaId: string | null
  nombreCuenta: string | null
  tipoServicio: TipoServicio
  modalidadCobro?: ModalidadCobro
  cantidadViajes?: number | null
  tarifaPorViaje?: number | null
  material?: MaterialTrabajo | null
  materiales?: MaterialTrabajo[]
  subtotalServicio?: number
  fechaTrabajo: string
  cantidadHoras: number
  tarifaPorHora: number
  subtotal: number
  porcentajeIva: number
  montoTotal: number
  montoAbonado: number
  saldoPendiente: number
  descripcion: string | null
  pagadoInmediato: boolean
  estado: EstadoTrabajo
  fechaCreacion: string
  fechaActualizacion: string
  fechaAnulacion: string | null
  motivoAnulacion: string | null
  tieneHistorialAbonos?: boolean
}

export interface GuardarTrabajo {
  codigoTrabajo: string
  clienteId: string
  tipoServicio: TipoServicio
  modalidadCobro?: ModalidadCobro
  cantidadViajes?: number | null
  tarifaPorViaje?: number | null
  material?: Omit<MaterialTrabajo, 'importe'> | null
  materiales?: Omit<MaterialTrabajo, 'importe'>[] | null
  fechaTrabajo: string
  cantidadHoras: number
  tarifaPorHora: number
  porcentajeIva: number
  descripcion: string | null
  pagadoInmediato: boolean
  cuentaId: string | null
}

export function materialesDeTrabajo(trabajo: Trabajo): MaterialTrabajo[] {
  return trabajo.materiales ?? (trabajo.material ? [trabajo.material] : [])
}

export function puedeEliminarTrabajo(trabajo: Trabajo): boolean {
  return (
    trabajo.estado === 'Pendiente' &&
    trabajo.montoAbonado === 0 &&
    !trabajo.pagadoInmediato &&
    !trabajo.tieneHistorialAbonos
  )
}

export function puedeAnularTrabajo(trabajo: Trabajo): boolean {
  return trabajo.estado !== 'Anulado' && trabajo.montoAbonado === 0
}

export interface TrabajosPage {
  items: Trabajo[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  gananciasDelPeriodo: number
  totalHoras: number
  horasPorServicio: Record<string, number>
  totalViajes?: number
  totalFacturado?: number
  totalPendiente?: number
  totalSubtotal?: number
  totalIva?: number
}

/** Convierte la representación HH.MM del backend a horas decimales para totales. */
export function horasDecimales(cantidadHoras: number): number {
  const horas = Math.trunc(cantidadHoras)
  const minutos = Math.round((cantidadHoras - horas) * 100)
  return horas + minutos / 60
}

export function formatearDuracion(horas: number): string {
  const totalMinutos = Math.round(horas * 60)
  return `${String(Math.floor(totalMinutos / 60)).padStart(2, '0')}:${String(totalMinutos % 60).padStart(2, '0')}`
}

export interface SiguienteCodigo {
  codigoSugerido: string
}

export interface VistaPreviaTrabajo {
  subtotal: number
  montoIva: number
  montoTotal: number
}

export const MAXIMO_HORAS = 999_999
export const MAXIMO_VIAJES = 999_999
export const MAXIMO_MONTO = MAXIMO_MONTO_COLONES

const nullableString = (value: unknown) => value === null || typeof value === 'string'
const isNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value)
const isTipoServicio = (value: unknown): value is TipoServicio =>
  typeof value === 'string' && (tiposServicio as readonly string[]).includes(value)
const isEstadoTrabajo = (value: unknown): value is EstadoTrabajo =>
  typeof value === 'string' && (estadosTrabajo as readonly string[]).includes(value)

function isMaterialTrabajo(value: unknown): value is MaterialTrabajo {
  if (typeof value !== 'object' || value === null) return false
  const m = value as Record<string, unknown>
  return (
    typeof m.nombre === 'string' &&
    m.nombre.trim().length > 0 &&
    ['cantidad', 'precioUnitario', 'importe'].every(
      (field) => isNumber(m[field]) && Number(m[field]) > 0,
    )
  )
}

export function isTrabajo(value: unknown): value is Trabajo {
  if (typeof value !== 'object' || value === null) return false
  const trabajo = value as Record<string, unknown>
  return (
    typeof trabajo.id === 'string' &&
    typeof trabajo.codigoTrabajo === 'string' &&
    typeof trabajo.clienteId === 'string' &&
    typeof trabajo.nombreCliente === 'string' &&
    nullableString(trabajo.cuentaId) &&
    nullableString(trabajo.nombreCuenta) &&
    isTipoServicio(trabajo.tipoServicio) &&
    (trabajo.modalidadCobro === undefined ||
      trabajo.modalidadCobro === 'Hora' ||
      trabajo.modalidadCobro === 'Viaje') &&
    (trabajo.modalidadCobro !== 'Viaje' ||
      (trabajo.tipoServicio === 'Vagoneta' &&
        Number.isInteger(trabajo.cantidadViajes) &&
        Number(trabajo.cantidadViajes) > 0 &&
        typeof trabajo.tarifaPorViaje === 'number' &&
        isNumber(trabajo.tarifaPorViaje) &&
        trabajo.tarifaPorViaje > 0)) &&
    (trabajo.materiales === undefined ||
      (Array.isArray(trabajo.materiales) &&
        trabajo.materiales.length <= 20 &&
        trabajo.materiales.every(isMaterialTrabajo))) &&
    (trabajo.material === undefined ||
      trabajo.material === null ||
      isMaterialTrabajo(trabajo.material)) &&
    (trabajo.subtotalServicio === undefined || isNumber(trabajo.subtotalServicio)) &&
    typeof trabajo.fechaTrabajo === 'string' &&
    [
      'cantidadHoras',
      'tarifaPorHora',
      'subtotal',
      'porcentajeIva',
      'montoTotal',
      'montoAbonado',
      'saldoPendiente',
    ].every((field) => isNumber(trabajo[field])) &&
    nullableString(trabajo.descripcion) &&
    typeof trabajo.pagadoInmediato === 'boolean' &&
    isEstadoTrabajo(trabajo.estado) &&
    typeof trabajo.fechaCreacion === 'string' &&
    typeof trabajo.fechaActualizacion === 'string' &&
    nullableString(trabajo.fechaAnulacion) &&
    nullableString(trabajo.motivoAnulacion)
  )
}

export function isTrabajosPage(value: unknown): value is TrabajosPage {
  if (typeof value !== 'object' || value === null) return false
  const page = value as Record<string, unknown>
  return (
    Array.isArray(page.items) &&
    page.items.every(isTrabajo) &&
    ['page', 'pageSize', 'totalCount', 'totalPages', 'gananciasDelPeriodo', 'totalHoras'].every(
      (field) => isNumber(page[field]),
    ) &&
    ['totalViajes', 'totalFacturado', 'totalPendiente', 'totalSubtotal', 'totalIva'].every(
      (field) => page[field] === undefined || isNumber(page[field]),
    ) &&
    typeof page.horasPorServicio === 'object' &&
    page.horasPorServicio !== null &&
    !Array.isArray(page.horasPorServicio) &&
    Object.values(page.horasPorServicio).every(isNumber)
  )
}

export function isSiguienteCodigo(value: unknown): value is SiguienteCodigo {
  if (typeof value !== 'object' || value === null) return false
  return typeof (value as Record<string, unknown>).codigoSugerido === 'string'
}

export function redondear2(valor: number) {
  return Math.round((valor + Number.EPSILON) * 100) / 100
}

/** Convierte horas y minutos a la convención del negocio: 2 h 30 min se guarda como 2.30. */
export function componerHoras(horas: number, minutos: number) {
  return redondear2(horas + minutos / 100)
}

/** Separa 2.30 en 2 horas y 30 minutos sin tratarlo como una fracción decimal. */
export function descomponerHoras(cantidadHoras: number) {
  const horas = Math.trunc(cantidadHoras)
  return { horas, minutos: Math.round((cantidadHoras - horas) * 100) }
}

export function calcularVistaPrevia(
  cantidadHoras: number,
  tarifaPorHora: number,
  porcentajeIva: number,
): VistaPreviaTrabajo | null {
  const dosDecimales = (valor: number) => /^\d+(?:\.\d{1,2})?$/.test(String(valor))
  const { horas, minutos } = descomponerHoras(cantidadHoras)
  if (
    !dosDecimales(cantidadHoras) ||
    cantidadHoras <= 0 ||
    horas > MAXIMO_HORAS ||
    minutos > 59 ||
    !dosDecimales(tarifaPorHora) ||
    tarifaPorHora <= 0 ||
    tarifaPorHora > MAXIMO_MONTO ||
    !dosDecimales(porcentajeIva) ||
    porcentajeIva < 0 ||
    porcentajeIva > 100
  )
    return null

  // Céntimos enteros: reproduce el redondeo decimal del backend sin errores de punto flotante.
  const centimos = (valor: number) => BigInt(valor.toFixed(2).replace('.', ''))
  const subtotal = (BigInt(horas * 60 + minutos) * centimos(tarifaPorHora) + 30n) / 60n
  const montoIva = (subtotal * centimos(porcentajeIva) + 5_000n) / 10_000n
  const montoTotal = subtotal + montoIva
  if (montoTotal <= 0n || montoTotal > 999_999_999_999n) return null
  return {
    subtotal: Number(subtotal) / 100,
    montoIva: Number(montoIva) / 100,
    montoTotal: Number(montoTotal) / 100,
  }
}

export const formatearMoneda = formatearColones

export function formatearHoras(cantidadHoras: number) {
  const { horas, minutos } = descomponerHoras(cantidadHoras)
  if (minutos === 0) return `${horas} h`
  return `${horas} h ${String(minutos).padStart(2, '0')} min`
}

export function formatearCantidadTrabajo(trabajo: Trabajo) {
  return trabajo.modalidadCobro === 'Viaje'
    ? `${trabajo.cantidadViajes} ${trabajo.cantidadViajes === 1 ? 'viaje' : 'viajes'}`
    : formatearHoras(trabajo.cantidadHoras)
}

export function calcularVistaPreviaViajes(
  cantidad: number,
  precio: number,
  iva: number,
): VistaPreviaTrabajo | null {
  const dosDecimales = (value: number) =>
    Number.isFinite(value) && /^\d+(?:\.\d{1,2})?$/.test(String(value))
  if (
    !Number.isInteger(cantidad) ||
    cantidad < 1 ||
    cantidad > MAXIMO_VIAJES ||
    !dosDecimales(precio) ||
    precio <= 0 ||
    precio > MAXIMO_MONTO ||
    !dosDecimales(iva) ||
    iva < 0 ||
    iva > 100
  )
    return null
  const centimos = (value: number) => BigInt(value.toFixed(2).replace('.', ''))
  const subtotal = BigInt(cantidad) * centimos(precio)
  const montoIva = (subtotal * centimos(iva) + 5_000n) / 10_000n
  const total = subtotal + montoIva
  if (total <= 0n || total > 999_999_999_999n) return null
  return {
    subtotal: Number(subtotal) / 100,
    montoIva: Number(montoIva) / 100,
    montoTotal: Number(total) / 100,
  }
}

export function formatearFecha(fecha: string) {
  const date = new Date(`${fecha}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return fecha
  return new Intl.DateTimeFormat('es-CR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Costa_Rica',
  }).format(date)
}

export function claseEstadoTrabajo(estado: EstadoTrabajo) {
  return `trabajo-status is-${estado.toLowerCase()}`
}

export function formatearFechaHora(fecha: string) {
  const date = new Date(fecha)
  if (Number.isNaN(date.getTime())) return fecha
  return new Intl.DateTimeFormat('es-CR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Costa_Rica',
  }).format(date)
}

export function fechaHoyCostaRica() {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'America/Costa_Rica',
  }).format(new Date())
}
