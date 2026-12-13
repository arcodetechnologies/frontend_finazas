import { registro, objeto } from '../finanzas/types'
export type EstadoConsumo = 'Pendiente' | 'Pagado'
export interface Consumo {
  id: string
  tipoTarjeta: string
  nombreTarjeta?: string
  tarjetaEliminada?: boolean
  activo?: boolean
  anulado?: boolean
  fechaConsumo: string
  descripcionComercio: string
  detalleAsignacion: string | null
  monto: number
  estado: EstadoConsumo
  fechaRegistro: string
  motivoAnulacion: string | null
  fechaAnulacion: string | null
}
export interface GuardarConsumo {
  tipoTarjeta: string
  fechaConsumo: string
  descripcionComercio: string
  detalleAsignacion: string | null
  monto: number
  estado: EstadoConsumo
}
export const tarjetas = [
  { value: 'TarjetaCreditoMutual', label: 'Crédito Mutual' },
  { value: 'TarjetaCreditoBac', label: 'Crédito BAC' },
]
export const estadosConsumo = ['Pendiente', 'Pagado'] as const
export const nombreTarjeta = (tipo: string, nombre?: string, eliminada = false) =>
  `${nombre || tarjetas.find((x) => x.value === tipo)?.label || tipo}${eliminada ? ' (eliminada)' : ''}`
export const isConsumo = (v: unknown): v is Consumo =>
  registro(
    v,
    ['id', 'tipoTarjeta', 'fechaConsumo', 'descripcionComercio', 'estado', 'fechaRegistro'],
    ['monto'],
  ) &&
  objeto(v) &&
  (v.estado === 'Pendiente' || v.estado === 'Pagado') &&
  (v.anulado === undefined || typeof v.anulado === 'boolean') &&
  (v.activo === undefined || typeof v.activo === 'boolean')

export interface TarjetaCredito {
  id: string
  codigo: string
  nombre: string
  banco: string
  ultimosCuatroDigitos: string | null
  eliminada: boolean
  fechaRegistro: string
  cantidadConsumos: number
}
export interface GuardarTarjetaCredito {
  nombre: string
  banco: string
  ultimosCuatroDigitos: string | null
}
export const isTarjetaCredito = (v: unknown): v is TarjetaCredito =>
  registro(v, ['id', 'codigo', 'nombre', 'banco', 'fechaRegistro'], ['cantidadConsumos']) &&
  objeto(v) &&
  typeof v.eliminada === 'boolean' &&
  (v.ultimosCuatroDigitos === null || typeof v.ultimosCuatroDigitos === 'string')
