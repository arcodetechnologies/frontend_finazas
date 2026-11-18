import { registro, objeto } from '../finanzas/types'
export interface Prestamo {
  id: string
  fechaPrestamo: string
  destinatario: string
  monto: number
  saldoPendiente: number
  descripcion: string | null
  cuentaId: string | null
  nombreCuenta: string | null
  estado: string
  fechaRegistro: string
  motivoCancelacion: string | null
  fechaCancelacion: string | null
}
export interface AbonoPrestamo {
  id: string
  prestamoId: string
  cuentaId: string
  nombreCuenta: string
  fechaAbono: string
  montoAbono: number
  nota: string | null
  anulado: boolean
  fechaRegistro: string
  motivoAnulacion: string | null
  fechaAnulacion: string | null
}
export interface DetallePrestamo {
  prestamo: Prestamo
  abonos: AbonoPrestamo[]
}
export interface GuardarPrestamo {
  fechaPrestamo: string
  destinatario: string
  monto: number
  descripcion: string | null
  cuentaId: string
}
export interface AbonarPrestamo {
  cuentaId: string
  fechaAbono: string
  montoAbono: number
  nota: string | null
}
export const estadosPrestamo = ['Activo', 'Pagado', 'Cancelado']
export const isPrestamo = (v: unknown): v is Prestamo =>
  registro(
    v,
    ['id', 'fechaPrestamo', 'destinatario', 'estado', 'fechaRegistro'],
    ['monto', 'saldoPendiente'],
  )
export const isAbonoPrestamo = (v: unknown): v is AbonoPrestamo =>
  registro(
    v,
    ['id', 'prestamoId', 'cuentaId', 'nombreCuenta', 'fechaAbono', 'fechaRegistro'],
    ['montoAbono'],
  ) &&
  objeto(v) &&
  typeof v.anulado === 'boolean'
export const isDetallePrestamo = (v: unknown): v is DetallePrestamo =>
  objeto(v) && isPrestamo(v.prestamo) && Array.isArray(v.abonos) && v.abonos.every(isAbonoPrestamo)
