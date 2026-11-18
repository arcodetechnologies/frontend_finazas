import { apiRequest } from '../../../shared/api/httpClient'
import { paginaValida, parametros } from '../types'
import type { FiltrosFinancieros, Pagina } from '../types'
export async function listarRegistros<T>(
  token: string,
  path: string,
  filtros: Partial<FiltrosFinancieros>,
  guard: (row: unknown) => row is T,
  signal?: AbortSignal,
): Promise<Pagina<T>> {
  const body = await apiRequest(`${path}?${parametros(filtros)}`, { accessToken: token, signal })
  if (!paginaValida(body, guard))
    throw new Error('No se pudo leer el listado. Intenta actualizarlo.')
  return body
}
export async function anularRegistro(token: string, path: string, motivo: string) {
  return apiRequest(`${path}/anular`, { accessToken: token, method: 'PATCH', body: { motivo } })
}
export async function crearRegistro<T>(token: string, path: string, body: unknown): Promise<T> {
  return (await apiRequest(path, {
    accessToken: token,
    method: 'POST',
    body,
  })) as T
}
export async function editarRegistro<T>(
  token: string,
  path: string,
  id: string,
  body: unknown,
): Promise<T> {
  return (await apiRequest(`${path}/${id}`, {
    accessToken: token,
    method: 'PUT',
    body,
  })) as T
}
export async function obtenerDetalle<T>(
  token: string,
  path: string,
  guard: (value: unknown) => value is T,
  signal?: AbortSignal,
): Promise<T> {
  const body = await apiRequest(path, { accessToken: token, signal })
  if (!guard(body)) throw new Error('No se pudo leer el detalle. Intenta actualizarlo.')
  return body
}
