import { apiRequest } from '../../../shared/api/httpClient'
import { isAbono, isAbonosPage } from '../types'
import type { Abono, AbonosPage, AbonosFilter, RegistrarAbono } from '../types'
import { isTrabajosPage } from '../../trabajos/types'
import type { TrabajosPage } from '../../trabajos/types'

export async function listarAbonos(
  token: string,
  filter: AbonosFilter,
  signal?: AbortSignal,
): Promise<AbonosPage> {
  const params = new URLSearchParams({ page: String(filter.page), pageSize: '10' })
  if (filter.search.trim()) params.set('search', filter.search.trim())
  if (filter.estado !== 'todos') params.set('anulado', String(filter.estado === 'anulados'))
  if (filter.fechaDesde) params.set('fechaDesde', filter.fechaDesde)
  if (filter.fechaHasta) params.set('fechaHasta', filter.fechaHasta)
  const body = await apiRequest(`/abonos?${params}`, { accessToken: token, signal })
  if (!isAbonosPage(body)) throw new Error('No se pudo leer el historial de abonos.')
  return body
}
export async function registrarAbono(token: string, data: RegistrarAbono): Promise<Abono> {
  const body = await apiRequest('/abonos', { accessToken: token, method: 'POST', body: data })
  if (!isAbono(body)) throw new Error('No se pudo leer el abono registrado.')
  return body
}
export async function anularAbono(token: string, id: string, motivo: string): Promise<Abono> {
  const body = await apiRequest(`/abonos/${id}/anular`, {
    accessToken: token,
    method: 'PATCH',
    body: { motivo },
  })
  if (!isAbono(body)) throw new Error('No se pudo leer la anulación del abono.')
  return body
}
export async function buscarTrabajosPendientes(
  token: string,
  search: string,
  signal?: AbortSignal,
): Promise<TrabajosPage> {
  const params = new URLSearchParams({ soloConSaldo: 'true', pageSize: '20', search })
  const body = await apiRequest(`/trabajos?${params}`, { accessToken: token, signal })
  if (!isTrabajosPage(body)) throw new Error('No se pudieron consultar los trabajos pendientes.')
  return body
}
