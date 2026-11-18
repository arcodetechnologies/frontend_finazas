import { type VistaPreviaTrabajo } from './types'
import { MAXIMO_MONTO } from '../../shared/constants/montos'

export const MAXIMO_CANTIDAD_MATERIAL = 999_999.99
export const MAXIMO_MATERIALES = 20

export interface VistaPreviaConMaterial extends VistaPreviaTrabajo {
  subtotalServicio: number
  subtotalMaterial: number
}

export function agregarMaterialVistaPrevia(
  transporte: VistaPreviaTrabajo | null,
  cantidad: number,
  precio: number,
  iva: number,
) {
  return agregarMaterialesVistaPrevia(transporte, [{ cantidad, precioUnitario: precio }], iva)
}

/** Redondea cada material a céntimos y aplica el IVA una sola vez sobre transporte + materiales. */
export function agregarMaterialesVistaPrevia(
  transporte: VistaPreviaTrabajo | null,
  materiales: ReadonlyArray<{ cantidad: number; precioUnitario: number }>,
  iva: number,
): VistaPreviaConMaterial | null {
  const dosDecimales = (value: number) =>
    Number.isFinite(value) && /^\d+(?:\.\d{1,2})?$/.test(String(value))
  if (
    !transporte ||
    materiales.length < 1 ||
    materiales.length > MAXIMO_MATERIALES ||
    !dosDecimales(iva) ||
    iva < 0 ||
    iva > 100
  )
    return null
  const centimos = (value: number) => BigInt(value.toFixed(2).replace('.', ''))
  let material = 0n
  for (const item of materiales) {
    if (
      !dosDecimales(item.cantidad) ||
      item.cantidad <= 0 ||
      item.cantidad > MAXIMO_CANTIDAD_MATERIAL ||
      !dosDecimales(item.precioUnitario) ||
      item.precioUnitario <= 0 ||
      item.precioUnitario > MAXIMO_MONTO
    )
      return null
    const importe = (centimos(item.cantidad) * centimos(item.precioUnitario) + 50n) / 100n
    if (importe <= 0n || importe > 999_999_999_999n) return null
    material += importe
  }
  const subtotal = centimos(transporte.subtotal) + material
  const montoIva = (subtotal * centimos(iva) + 5_000n) / 10_000n
  const montoTotal = subtotal + montoIva
  if (montoTotal > 999_999_999_999n) return null
  return {
    subtotalServicio: transporte.subtotal,
    subtotalMaterial: Number(material) / 100,
    subtotal: Number(subtotal) / 100,
    montoIva: Number(montoIva) / 100,
    montoTotal: Number(montoTotal) / 100,
  }
}
