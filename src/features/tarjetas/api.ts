import { apiRequest } from '../../shared/api/httpClient'
import { isTarjetaCredito } from './types'
import type { GuardarTarjetaCredito, TarjetaCredito } from './types'

export async function listarTarjetas(
  token: string,
  signal?: AbortSignal,
): Promise<TarjetaCredito[]> {
  const data = await apiRequest('/tarjetas/catalogo?incluirEliminadas=true', {
    accessToken: token,
    signal,
  })
  if (!Array.isArray(data) || !data.every(isTarjetaCredito))
    throw new Error('No se pudo leer el listado de tarjetas.')
  return data
}
export async function guardarTarjeta(token: string, data: GuardarTarjetaCredito, id?: string) {
  return apiRequest(`/tarjetas/catalogo${id ? `/${id}` : ''}`, {
    accessToken: token,
    method: id ? 'PUT' : 'POST',
    body: data,
  })
}
export async function eliminarTarjeta(token: string, id: string) {
  await apiRequest(`/tarjetas/catalogo/${id}`, { accessToken: token, method: 'DELETE' })
}
export async function reiniciarGastosTarjeta(token: string, id: string) {
  await apiRequest(`/tarjetas/catalogo/${id}/reiniciar-gastos`, {
    accessToken: token,
    method: 'POST',
    body: { confirmado: true },
  })
}
