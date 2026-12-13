import { apiRequest } from '../../shared/api/httpClient'
import { isMovimientosSobrePage, isSobre } from './types'
import type { MovimientosSobrePage, Sobre } from './types'

function operationId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export async function listarSobres(token: string, signal?: AbortSignal): Promise<Sobre[]> {
  const body = await apiRequest('/sobres', { accessToken: token, signal })
  if (!Array.isArray(body) || !body.every(isSobre)) throw new Error('No se pudo leer los sobres.')
  return body
}

export async function crearSobre(
  token: string,
  request: { nombre: string; cuentaId: string; montoInicial: number; nota?: string },
): Promise<Sobre> {
  const body = await apiRequest('/sobres', {
    accessToken: token,
    method: 'POST',
    body: { operacionId: operationId(), ...request },
  })
  if (!isSobre(body)) throw new Error('No se pudo crear el sobre.')
  return body
}

export async function moverDineroSobre(
  token: string,
  id: string,
  tipo: 'depositos' | 'retiros',
  monto: number,
  nota?: string,
): Promise<Sobre> {
  const body = await apiRequest(`/sobres/${id}/${tipo}`, {
    accessToken: token,
    method: 'POST',
    body: { operacionId: operationId(), monto, ...(nota?.trim() ? { nota: nota.trim() } : {}) },
  })
  if (!isSobre(body)) throw new Error('No se pudo actualizar el saldo del sobre.')
  return body
}

export async function listarMovimientosSobre(
  token: string,
  id: string,
  page = 1,
  signal?: AbortSignal,
): Promise<MovimientosSobrePage> {
  const body = await apiRequest(`/sobres/${id}/movimientos?page=${page}&pageSize=10`, {
    accessToken: token,
    signal,
  })
  if (!isMovimientosSobrePage(body)) throw new Error('No se pudo leer el historial del sobre.')
  return body
}

export async function eliminarSobre(token: string, id: string): Promise<void> {
  await apiRequest(`/sobres/${id}`, { accessToken: token, method: 'DELETE' })
}
