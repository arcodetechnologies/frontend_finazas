import { MAXIMO_MONTO } from '../../shared/constants/montos'
export function texto(data: FormData, key: string) {
  return String(data.get(key) ?? '').trim()
}
export function monto(data: FormData, key = 'monto') {
  const value = texto(data, key)
  if (!/^\d+(?:\.\d{1,2})?$/.test(value) || Number(value) <= 0 || Number(value) > MAXIMO_MONTO)
    throw new Error('Usa un monto positivo con hasta dos decimales.')
  return Number(value)
}
