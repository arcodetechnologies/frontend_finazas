import { registro, objeto } from '../finanzas/types'
export interface ItemCotizacion {
  id: string
  equipo: string
  descripcion: string | null
  cantidadHoras: number
  tarifaPorHora: number
  monto: number
}
export interface Cotizacion {
  id: string
  clienteId: string
  nombreCliente: string
  fecha: string
  validezDias: number
  validaHasta: string
  porcentajeIva: number
  subtotal: number
  montoTotal: number
  notasInternas: string | null
  terminosCondiciones: string | null
  fechaRegistro: string
  items: ItemCotizacion[]
}
export const isCotizacion = (v: unknown): v is Cotizacion =>
  registro(
    v,
    ['id', 'clienteId', 'nombreCliente', 'fecha', 'validaHasta', 'fechaRegistro'],
    ['validezDias', 'porcentajeIva', 'subtotal', 'montoTotal'],
  ) &&
  objeto(v) &&
  Array.isArray(v.items) &&
  v.items.every((i) => registro(i, ['id', 'equipo'], ['cantidadHoras', 'tarifaPorHora', 'monto']))
