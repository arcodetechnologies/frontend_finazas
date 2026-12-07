import { apiRequest } from '../../../shared/api/httpClient'
import { isAbono, isAbonosPage, isDistribucionAbonoCliente, isRegistroAbonoCliente } from '../types'
import type {
  Abono,
  AbonosPage,
  AbonosFilter,
  RegistrarAbono,
  EditarAbono,
  RegistrarAbonoCliente,
  RegistroAbonoCliente,
  DistribucionAbonoCliente,
} from '../types'
import { isTrabajosPage } from '../../trabajos/types'
import type { TrabajosPage } from '../../trabajos/types'

export async function obtenerAbono(
  token: string,
  id: string,
  signal?: AbortSignal,
): Promise<Abono> {
  const body = await apiRequest(`/abonos/${id}`, { accessToken: token, signal })
  if (!isAbono(body)) throw new Error('No se pudieron consultar los datos del abono.')
  return body
}
export async function editarAbono(token: string, id: string, data: EditarAbono): Promise<Abono> {
  const body = await apiRequest(`/abonos/${id}`, { accessToken: token, method: 'PUT', body: data })
  if (!isAbono(body)) throw new Error('No se pudo leer el abono actualizado.')
  return body
}
export async function eliminarAbono(token: string, id: string, motivo: string): Promise<Abono> {
  const body = await apiRequest(`/abonos/${id}`, {
    accessToken: token,
    method: 'DELETE',
    body: { motivo },
  })
  if (!isAbono(body)) throw new Error('No se pudo confirmar la eliminación del abono.')
  return body
}

export async function listarAbonos(
  token: string,
  filter: AbonosFilter,
  signal?: AbortSignal,
): Promise<AbonosPage> {
  const params = new URLSearchParams({ page: String(filter.page), pageSize: '10' })
  if (filter.search.trim()) params.set('search', filter.search.trim())
  if (filter.clienteId) params.set('clienteId', filter.clienteId)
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
export async function registrarAbonoCliente(
  token: string,
  data: RegistrarAbonoCliente,
): Promise<RegistroAbonoCliente> {
  const body = await apiRequest('/abonos/por-cliente', {
    accessToken: token,
    method: 'POST',
    body: data,
  })
  if (!isRegistroAbonoCliente(body)) throw new Error('No se pudo leer el abono distribuido.')
  return body
}
export async function consultarDistribucionCliente(
  token: string,
  clienteId: string,
  montoAbono: number,
  signal?: AbortSignal,
): Promise<DistribucionAbonoCliente> {
  const params = new URLSearchParams({ montoAbono: String(montoAbono) })
  const body = await apiRequest(`/abonos/por-cliente/${clienteId}/distribucion?${params}`, {
    accessToken: token,
    signal,
  })
  if (!isDistribucionAbonoCliente(body))
    throw new Error('No se pudo consultar la distribución del abono.')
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
