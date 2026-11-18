export const tiposCuenta = ['Otra', 'Efectivo', 'BCR', 'BAC', 'Mutual'] as const
export type TipoCuenta = (typeof tiposCuenta)[number]

export interface Cuenta {
  id: string
  nombreCuenta: string
  saldoActual: number
  activa: boolean
  tipoCuenta?: TipoCuenta
}
export interface MovimientoCuenta {
  id: string
  fechaMovimiento: string
  tipo: string
  monto: number
  saldoResultante: number
  descripcion: string | null
  referenciaTipo: string | null
  referenciaId: string | null
}
export interface MovimientosCuentaPage {
  cuenta: Cuenta
  items: MovimientoCuenta[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  totalEntradas: number
  totalSalidas: number
}
export function isCuenta(value: unknown): value is Cuenta {
  if (typeof value !== 'object' || !value) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.nombreCuenta === 'string' &&
    typeof v.saldoActual === 'number' &&
    Number.isFinite(v.saldoActual) &&
    typeof v.activa === 'boolean' &&
    (v.tipoCuenta === undefined || tiposCuenta.includes(v.tipoCuenta as TipoCuenta))
  )
}
export function isMovimientosPage(value: unknown): value is MovimientosCuentaPage {
  if (typeof value !== 'object' || !value) return false
  const v = value as Record<string, unknown>
  return (
    isCuenta(v.cuenta) &&
    ['page', 'pageSize', 'totalCount', 'totalPages', 'totalEntradas', 'totalSalidas'].every(
      (key) => typeof v[key] === 'number' && Number.isFinite(v[key]),
    ) &&
    Array.isArray(v.items) &&
    v.items.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.fechaMovimiento === 'string' &&
        typeof item.tipo === 'string' &&
        typeof item.monto === 'number' &&
        Number.isFinite(item.monto) &&
        typeof item.saldoResultante === 'number' &&
        Number.isFinite(item.saldoResultante) &&
        ['descripcion', 'referenciaTipo', 'referenciaId'].every(
          (key) => item[key] === null || typeof item[key] === 'string',
        ),
    )
  )
}
