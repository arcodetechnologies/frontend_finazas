import { MAXIMO_MONTO } from '../constants/montos'
export const MAXIMO_MONTO_COLONES = MAXIMO_MONTO

const moneda = new Intl.NumberFormat('es-CR', {
  style: 'currency',
  currency: 'CRC',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatearColones(value: number) {
  return moneda
    .formatToParts(value)
    .map((part) => (part.type === 'group' ? '.' : part.value))
    .join('')
}

export interface EntradaColones {
  /** Cadena decimal sin separadores de miles; null indica entrada inválida, '' un campo vacío. */
  value: string | null
  text: string
  error: string
}

function agruparEntero(value: string) {
  return value.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export function mostrarMontoEditable(value: string) {
  if (!value) return ''
  const [entero, decimales] = value.split('.')
  return agruparEntero(entero) + (decimales === undefined ? '' : ',' + decimales)
}

/** En edición se retiran los puntos que el control ya agregó. Al pegar se valida el formato completo. */
export function interpretarColones(input: string, edicion = false): EntradaColones {
  const text = input
    .trim()
    .replace(/^(?:₡|CRC)\s*/i, '')
    .replace(/\s/g, '')
  if (!text) return { value: '', text: '', error: '' }
  const invalid = (error = 'Usa un monto como 2.000 o 2.000,50.') => ({
    value: null,
    text: input,
    error,
  })
  if (!/^[\d.,]+$/.test(text)) return invalid()
  const partes = text.split(',')
  if (partes.length > 2) return invalid()
  let entero = partes[0] || '0'
  let fraccion = partes[1]
  if (fraccion !== undefined && !/^\d{0,2}$/.test(fraccion))
    return invalid('El monto admite como máximo dos decimales.')
  if (edicion) entero = entero.replace(/\./g, '')
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(entero)) {
    // También acepta pegar una cantidad sin agrupar con punto decimal, por ejemplo 2000.50.
    const decimal = fraccion === undefined ? /^(\d+)\.(\d{1,2})$/.exec(entero) : null
    if (!decimal) return invalid()
    entero = decimal[1]
    fraccion = decimal[2]
  }
  entero = entero.replace(/\./g, '').replace(/^0+(?=\d)/, '')
  const fractionValue = fraccion?.replace(/0+$/, '')
  const value = entero + (fractionValue ? '.' + fractionValue : '')
  return {
    value,
    text: agruparEntero(entero) + (fraccion === undefined ? '' : ',' + fraccion),
    error: '',
  }
}

export const formatearMoneda = formatearColones
