import { apiRequest } from '../../../shared/api/httpClient'
import { isCliente, isClientesPage } from '../types'
import type { Cliente, ClientesPage, GuardarCliente } from '../types'

export async function eliminarCliente(token: string, id: string): Promise<void> {
  await apiRequest(`/clientes/${id}`, { accessToken: token, method: 'DELETE' })
}

export async function listarClientes(
  token: string,
  query: {
    search: string
    estado: string
    page: number
    pageSize?: number
    signal?: AbortSignal
  },
): Promise<ClientesPage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize ?? 10),
  })
  if (query.search.trim()) params.set('search', query.search.trim())
  if (query.estado !== 'todos') params.set('activo', String(query.estado === 'activos'))
  const body = await apiRequest(`/clientes?${params}`, { accessToken: token, signal: query.signal })
  if (!isClientesPage(body)) throw new Error('No se pudo leer el listado de clientes.')
  return body
}

export async function guardarCliente(
  token: string,
  data: GuardarCliente,
  id?: string,
): Promise<Cliente> {
  const body = await apiRequest(id ? `/clientes/${id}` : '/clientes', {
    accessToken: token,
    method: id ? 'PUT' : 'POST',
    body: data,
  })
  if (!isCliente(body)) throw new Error('No se pudo leer el cliente guardado.')
  return body
}

export async function cambiarEstadoCliente(
  token: string,
  id: string,
  activo: boolean,
): Promise<Cliente> {
  const body = await apiRequest(`/clientes/${id}/estado`, {
    accessToken: token,
    method: 'PATCH',
    body: { activo },
  })
  if (!isCliente(body)) throw new Error('No se pudo leer el estado del cliente.')
  return body
}
