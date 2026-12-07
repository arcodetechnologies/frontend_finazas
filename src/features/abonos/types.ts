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
export type RegistrarAbonoCliente = Omit<RegistrarAbono, 'trabajoId'>
export interface DistribucionAbonoCliente {
  clienteId: string
  nombreCliente: string
  saldoPendiente: number
  trabajosPendientes: number
  montoAbono: number
  excedente: number
  aplicaciones: {
    trabajoId: string
    codigoTrabajo: string
    fechaTrabajo: string
    saldoAnterior: number
    montoAbono: number
    saldoRestante: number
  }[]
}
export interface RegistroAbonoCliente {
  operacionId: string
  montoAbono: number
  abonos: Abono[]
}
export function isDistribucionAbonoCliente(value: unknown): value is DistribucionAbonoCliente {
  return (
    registro(
      value,
      ['clienteId', 'nombreCliente'],
      ['saldoPendiente', 'trabajosPendientes', 'montoAbono', 'excedente'],
    ) &&
    Array.isArray(value.aplicaciones) &&
    value.aplicaciones.every((a) =>
      registro(
        a,
        ['trabajoId', 'codigoTrabajo', 'fechaTrabajo'],
        ['saldoAnterior', 'montoAbono', 'saldoRestante'],
      ),
    )
  )
}
export function isRegistroAbonoCliente(value: unknown): value is RegistroAbonoCliente {
  return (
    registro(value, ['operacionId'], ['montoAbono']) &&
    Array.isArray(value.abonos) &&
    value.abonos.every(isAbono)
  )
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
  clienteId?: string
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
import { registro } from '../finanzas/types'
