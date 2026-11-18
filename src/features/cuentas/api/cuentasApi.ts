import { apiRequest } from '../../../shared/api/httpClient'
import { isCuenta, isMovimientosPage } from '../types'
import type { Cuenta, MovimientosCuentaPage, TipoCuenta } from '../types'

export async function listarCuentas(
  token: string,
  query: { activa?: boolean; signal?: AbortSignal } = {},
): Promise<Cuenta[]> {
  const params = new URLSearchParams()
  if (query.activa !== undefined) params.set('activa', String(query.activa))
  const body = await apiRequest(`/cuentas${params.size ? `?${params}` : ''}`, {
    accessToken: token,
    signal: query.signal,
  })
  if (!Array.isArray(body) || !body.every(isCuenta))
    throw new Error('No se pudo leer el listado de cuentas.')
  return body
}
export async function guardarCuenta(
  token: string,
  nombreCuenta: string,
  id?: string,
  montoInicial?: number,
  tipoCuenta?: TipoCuenta,
): Promise<Cuenta> {
  const body = await apiRequest(id ? `/cuentas/${id}` : '/cuentas', {
    accessToken: token,
    method: id ? 'PUT' : 'POST',
    body: { nombreCuenta, ...(id ? {} : { montoInicial }), ...(tipoCuenta ? { tipoCuenta } : {}) },
  })
  if (!isCuenta(body)) throw new Error('No se pudo leer la cuenta guardada.')
  return body
}
export function crearCuenta(token: string, nombreCuenta: string, montoInicial?: number) {
  return guardarCuenta(token, nombreCuenta, undefined, montoInicial)
}
export async function cambiarEstadoCuenta(
  token: string,
  id: string,
  activa: boolean,
): Promise<Cuenta> {
  const body = await apiRequest(`/cuentas/${id}/estado`, {
    accessToken: token,
    method: 'PATCH',
    body: { activa },
  })
  if (!isCuenta(body)) throw new Error('No se pudo leer el estado de la cuenta.')
  return body
}
export async function listarMovimientos(
  token: string,
  id: string,
  page: number,
  desde: string,
  hasta: string,
  signal?: AbortSignal,
): Promise<MovimientosCuentaPage> {
  const params = new URLSearchParams({ page: String(page), pageSize: '10' })
  if (desde) params.set('fechaDesde', desde)
  if (hasta) params.set('fechaHasta', hasta)
  const body = await apiRequest(`/cuentas/${id}/movimientos?${params}`, {
    accessToken: token,
    signal,
  })
  if (!isMovimientosPage(body)) throw new Error('No se pudo leer el historial de movimientos.')
  return body
}
