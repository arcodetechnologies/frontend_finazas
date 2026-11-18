export interface Abono {
  id: string
  clienteId: string
  nombreCliente: string
  trabajoId: string
  codigoTrabajo: string
  cuentaId: string
  nombreCuenta: string
  fechaAbono: string
  montoAbono: number
  nota: string | null
  origen: 'Manual' | 'PagoInmediato'
  fechaRegistro: string
  anulado: boolean
  permiteAnular: boolean
  fechaAnulacion: string | null
  motivoAnulacion: string | null
  versionEdicion?: string
}
export interface RegistrarAbono {
  operacionId: string
  clienteId: string
  trabajoId: string
  cuentaId: string
  fechaAbono: string
  montoAbono: number
  nota: string | null
}
export interface EditarAbono {
  cuentaId: string
  fechaAbono: string
  montoAbono: number
  nota: string | null
  versionEsperada: string
}
export interface AbonosPage {
  items: Abono[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  totalVigente: number
}
export interface AbonosFilter {
  search: string
  estado: string
  fechaDesde: string
  fechaHasta: string
  page: number
}
export function isAbono(value: unknown): value is Abono {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    [
      'id',
      'clienteId',
      'nombreCliente',
      'trabajoId',
      'codigoTrabajo',
      'cuentaId',
      'nombreCuenta',
      'fechaAbono',
      'fechaRegistro',
    ].every((k) => typeof v[k] === 'string') &&
    (v.versionEdicion === undefined ||
      (typeof v.versionEdicion === 'string' && /^[A-F0-9]{64}$/.test(v.versionEdicion))) &&
    typeof v.montoAbono === 'number' &&
    Number.isFinite(v.montoAbono) &&
    (v.origen === 'Manual' || v.origen === 'PagoInmediato') &&
    typeof v.anulado === 'boolean' &&
    typeof v.permiteAnular === 'boolean' &&
    ['nota', 'fechaAnulacion', 'motivoAnulacion'].every(
      (k) => v[k] === null || typeof v[k] === 'string',
    )
  )
}
export function isAbonosPage(value: unknown): value is AbonosPage {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    Array.isArray(v.items) &&
    v.items.every(isAbono) &&
    ['page', 'pageSize', 'totalCount', 'totalPages', 'totalVigente'].every(
      (k) => typeof v[k] === 'number' && Number.isFinite(v[k]),
    )
  )
}
