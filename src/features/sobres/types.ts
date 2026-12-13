export interface Sobre {
  id: string
  nombre: string
  cuentaId: string
  cuenta: string
  saldoActual: number
  fechaCreacion: string
  activo: boolean
}

export interface MovimientoSobre {
  id: string
  operacionId: string
  fechaMovimiento: string
  tipo: 'Deposito' | 'Retiro' | string
  monto: number
  saldoResultante: number
  nota: string | null
}

export interface MovimientosSobrePage {
  sobre: Sobre
  items: MovimientoSobre[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  totalDepositos: number
  totalRetiros: number
}

export function isSobre(value: unknown): value is Sobre {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.nombre === 'string' &&
    typeof v.cuentaId === 'string' &&
    typeof v.cuenta === 'string' &&
    typeof v.saldoActual === 'number' &&
    Number.isFinite(v.saldoActual) &&
    typeof v.fechaCreacion === 'string' &&
    typeof v.activo === 'boolean'
  )
}

function isMovimiento(value: unknown): value is MovimientoSobre {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.operacionId === 'string' &&
    typeof v.fechaMovimiento === 'string' &&
    typeof v.tipo === 'string' &&
    typeof v.monto === 'number' &&
    Number.isFinite(v.monto) &&
    typeof v.saldoResultante === 'number' &&
    Number.isFinite(v.saldoResultante) &&
    (v.nota === null || typeof v.nota === 'string')
  )
}

export function isMovimientosSobrePage(value: unknown): value is MovimientosSobrePage {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    isSobre(v.sobre) &&
    Array.isArray(v.items) &&
    v.items.every(isMovimiento) &&
    typeof v.page === 'number' &&
    typeof v.pageSize === 'number' &&
    typeof v.totalCount === 'number' &&
    typeof v.totalPages === 'number' &&
    typeof v.totalDepositos === 'number' &&
    typeof v.totalRetiros === 'number'
  )
}
