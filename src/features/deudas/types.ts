import { registro, objeto } from '../finanzas/types'
export interface Deuda {
  id: string
  fechaDeuda: string
  acreedor: string
  montoTotal: number
  saldoPendiente: number
  estado: string
  descripcion: string | null
  fechaRegistro: string
  motivoAnulacion: string | null
}
export interface AbonoDeuda {
  id: string
  deudaId: string
  cuentaId: string
  nombreCuenta: string
  fechaAbono: string
  montoAbono: number
  nota: string | null
  anulado: boolean
  fechaRegistro: string
  motivoAnulacion: string | null
}
export const isDeuda = (v: unknown): v is Deuda =>
  registro(
    v,
    ['id', 'fechaDeuda', 'acreedor', 'estado', 'fechaRegistro'],
    ['montoTotal', 'saldoPendiente'],
  )
export const isAbonoDeuda = (v: unknown): v is AbonoDeuda =>
  registro(
    v,
    ['id', 'deudaId', 'cuentaId', 'nombreCuenta', 'fechaAbono', 'fechaRegistro'],
    ['montoAbono'],
  ) &&
  objeto(v) &&
  typeof v.anulado === 'boolean'
