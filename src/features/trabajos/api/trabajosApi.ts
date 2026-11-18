import { apiRequest } from '../../../shared/api/httpClient'
import { isSiguienteCodigo, isTrabajo, isTrabajosPage } from '../types'
import type { GuardarTrabajo, SiguienteCodigo, Trabajo, TrabajosPage } from '../types'

export async function eliminarTrabajo(token: string, id: string): Promise<void> {
  await apiRequest(`/trabajos/${id}`, { accessToken: token, method: 'DELETE' })
}

export async function listarTrabajos(
  token: string,
  query: {
    search: string
    estado: string
    tipoServicio: string
    page: number
    signal?: AbortSignal
  },
): Promise<TrabajosPage> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: '10' })
  if (query.search.trim()) params.set('search', query.search.trim())
  if (query.estado !== 'todos') params.set('estado', query.estado)
  if (query.tipoServicio !== 'todos') params.set('tipoServicio', query.tipoServicio)
  const body = await apiRequest(`/trabajos?${params}`, {
    accessToken: token,
    signal: query.signal,
  })
  if (!isTrabajosPage(body)) throw new Error('No se pudo leer el listado de trabajos.')
  return body
}

export async function obtenerSiguienteCodigo(token: string): Promise<SiguienteCodigo> {
  const body = await apiRequest('/trabajos/siguiente-codigo', { accessToken: token })
  if (!isSiguienteCodigo(body)) throw new Error('No se pudo sugerir un código de trabajo.')
  return body
}

export async function guardarTrabajo(
  token: string,
  data: GuardarTrabajo,
  id?: string,
): Promise<Trabajo> {
  const body = await apiRequest(id ? `/trabajos/${id}` : '/trabajos', {
    accessToken: token,
    method: id ? 'PUT' : 'POST',
    body: data,
  })
  if (!isTrabajo(body)) throw new Error('No se pudo leer el trabajo guardado.')
  return body
}

export async function anularTrabajo(token: string, id: string, motivo: string): Promise<Trabajo> {
  const body = await apiRequest(`/trabajos/${id}/anular`, {
    accessToken: token,
    method: 'PATCH',
    body: { motivo },
  })
  if (!isTrabajo(body)) throw new Error('No se pudo leer el trabajo anulado.')
  return body
}

export { listarCuentas, crearCuenta } from '../../cuentas/api/cuentasApi'
