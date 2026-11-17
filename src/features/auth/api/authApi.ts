import { apiRequest } from '../../../shared/api/httpClient'
import { isAuthenticatedUser, isLoginResponse } from '../types'
import type { AuthenticatedUser, LoginCredentials, LoginResponse } from '../types'

export async function login(credentials: LoginCredentials): Promise<LoginResponse> {
  const body = await apiRequest('/auth/login', { method: 'POST', body: credentials })
  if (!isLoginResponse(body)) throw new Error('El servidor devolvió una sesión inválida.')
  return body
}

export async function getCurrentUser(accessToken: string): Promise<AuthenticatedUser> {
  const body = await apiRequest('/auth/me', { accessToken })
  if (!isAuthenticatedUser(body))
    throw new Error('No se pudo verificar la información de tu cuenta.')
  return body
}

let pendingRefresh: Promise<LoginResponse> | null = null

export function refreshSession(): Promise<LoginResponse> {
  // StrictMode y varias peticiones de una pestaña comparten una sola renovación.
  pendingRefresh ??= apiRequest('/auth/refresh', { method: 'POST' })
    .then((body) => {
      if (!isLoginResponse(body)) throw new Error('El servidor devolvió una sesión inválida.')
      return body
    })
    .finally(() => {
      pendingRefresh = null
    })
  return pendingRefresh
}

export async function logout() {
  await apiRequest('/auth/logout', { method: 'POST' })
}
