export const tiposServicio = ['BackHoe', 'Vagoneta'] as const
export type TipoServicio = (typeof tiposServicio)[number]

export const estadosTrabajo = ['Pendiente', 'Parcial', 'Pagado', 'Anulado'] as const
export type EstadoTrabajo = (typeof estadosTrabajo)[number]

export interface Cuenta {
  id: string
  nombreCuenta: string
  saldoActual: number
  activa: boolean
}

export interface Trabajo {
  id: string
  codigoTrabajo: string
  clienteId: string
  nombreCliente: string
  cuentaId: string | null
  nombreCuenta: string | null
  tipoServicio: TipoServicio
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
}

export interface GuardarTrabajo {
  codigoTrabajo: string
  clienteId: string
  tipoServicio: TipoServicio
  fechaTrabajo: string
  cantidadHoras: number
  tarifaPorHora: number
  porcentajeIva: number
  descripcion: string | null
  pagadoInmediato: boolean
  cuentaId: string | null
}

export interface TrabajosPage {
  items: Trabajo[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  gananciasDelPeriodo: number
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
export const MAXIMO_MONTO = 9_999_999_999.99

const nullableString = (value: unknown) => value === null || typeof value === 'string'
const isNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value)
const isTipoServicio = (value: unknown): value is TipoServicio =>
  typeof value === 'string' && (tiposServicio as readonly string[]).includes(value)
const isEstadoTrabajo = (value: unknown): value is EstadoTrabajo =>
  typeof value === 'string' && (estadosTrabajo as readonly string[]).includes(value)

export function isCuenta(value: unknown): value is Cuenta {
  if (typeof value !== 'object' || value === null) return false
  const cuenta = value as Record<string, unknown>
  return (
    typeof cuenta.id === 'string' &&
    typeof cuenta.nombreCuenta === 'string' &&
    isNumber(cuenta.saldoActual) &&
    typeof cuenta.activa === 'boolean'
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
    ['page', 'pageSize', 'totalCount', 'totalPages', 'gananciasDelPeriodo'].every((field) =>
      isNumber(page[field]),
    )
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

const moneda = new Intl.NumberFormat('es-CR', {
  style: 'currency',
  currency: 'CRC',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatearMoneda(valor: number) {
  return moneda.format(valor)
}

export function formatearHoras(cantidadHoras: number) {
  const { horas, minutos } = descomponerHoras(cantidadHoras)
  if (minutos === 0) return `${horas} h`
  return `${horas} h ${String(minutos).padStart(2, '0')} min`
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
