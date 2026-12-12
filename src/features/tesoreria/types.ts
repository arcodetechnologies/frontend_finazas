import { registro, objeto } from '../finanzas/types'
export interface Gasto {
  id: string
  fechaGasto: string
  montoGasto: number
  descripcion: string
  tipoGasto: string
  cuentaId: string
  nombreCuenta: string
  anulado: boolean
  fechaRegistro: string
  motivoAnulacion: string | null
}
export interface Transferencia {
  id: string
  fechaTransferencia: string
  cuentaOrigenId: string
  cuentaOrigen: string
  cuentaDestinoId: string
  cuentaDestino: string
  monto: number
  descripcion: string | null
  estado: string
  fechaRegistro: string
  motivoAnulacion: string | null
}
export interface Transaccion {
  id: string
  cuentaId: string
  nombreCuenta: string
  fechaMovimiento: string
  tipo: string
  monto: number
  saldoResultante: number
  referenciaTipo: string | null
  referenciaId: string | null
  descripcion: string | null
}
export interface GuardarGasto {
  fechaGasto: string
  montoGasto: number
  descripcion: string
  tipoGasto: string
  cuentaId: string
}
export interface GuardarTransferencia {
  fechaTransferencia: string
  cuentaOrigenId: string
  cuentaDestinoId: string
  monto: number
  descripcion: string | null
}
export const categoriasGasto = ['Personal', 'BackHoe', 'Vagoneta', 'Lujocri', 'Familia']
export const isGasto = (v: unknown): v is Gasto =>
  registro(
    v,
    ['id', 'fechaGasto', 'descripcion', 'tipoGasto', 'cuentaId', 'nombreCuenta', 'fechaRegistro'],
    ['montoGasto'],
  ) &&
  objeto(v) &&
  typeof v.anulado === 'boolean'
export const isTransferencia = (v: unknown): v is Transferencia =>
  registro(
    v,
    [
      'id',
      'fechaTransferencia',
      'cuentaOrigenId',
      'cuentaOrigen',
      'cuentaDestinoId',
      'cuentaDestino',
      'estado',
      'fechaRegistro',
    ],
    ['monto'],
  )
export const isTransaccion = (v: unknown): v is Transaccion =>
  registro(
    v,
    ['id', 'cuentaId', 'nombreCuenta', 'fechaMovimiento', 'tipo'],
    ['monto', 'saldoResultante'],
  )
