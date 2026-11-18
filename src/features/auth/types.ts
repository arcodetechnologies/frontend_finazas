export interface LoginCredentials {
  email: string
  password: string
}

export interface AuthenticatedUser {
  id: string
  nombreCompleto: string
  correo: string
  rol: string
}

export interface LoginResponse {
  accessToken: string
  expiresAt: string
  user: AuthenticatedUser
}

export function isAuthenticatedUser(value: unknown): value is AuthenticatedUser {
  if (typeof value !== 'object' || value === null) return false
  const user = value as Record<string, unknown>
  return (
    typeof user.id === 'string' &&
    typeof user.nombreCompleto === 'string' &&
    typeof user.correo === 'string' &&
    typeof user.rol === 'string'
  )
}

export function isLoginResponse(value: unknown): value is LoginResponse {
  if (typeof value !== 'object' || value === null) return false
  const response = value as Record<string, unknown>
  return (
    typeof response.accessToken === 'string' &&
    response.accessToken.length > 0 &&
    typeof response.expiresAt === 'string' &&
    Date.parse(response.expiresAt) > Date.now() &&
    isAuthenticatedUser(response.user)
  )
}
