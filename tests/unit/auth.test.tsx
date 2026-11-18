import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../src/features/auth/context/AuthProvider'
import { useAuth } from '../../src/features/auth/hooks/useAuth'
import { login, logout, getCurrentUser, refreshSession } from '../../src/features/auth/api/authApi'
import { apiRequest, ApiError } from '../../src/shared/api/httpClient'

vi.mock('../../src/features/auth/api/authApi', () => ({
  login: vi.fn(),
  logout: vi.fn(),
  getCurrentUser: vi.fn(),
  refreshSession: vi.fn(),
}))
const user = {
  id: 'user-1',
  nombreCompleto: 'Ana Pruebas',
  correo: 'ana@example.test',
  rol: 'Admin',
}
const credentials = { email: user.correo, password: 'contraseña-de-prueba' }
const session = (accessToken = 'token-prueba') => ({
  accessToken,
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  user,
})

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  vi.mocked(login).mockImplementation(async () => session())
  vi.mocked(logout).mockResolvedValue(undefined)
  vi.mocked(refreshSession).mockRejectedValue(new ApiError('Sin sesión', 401))
  vi.mocked(getCurrentUser).mockResolvedValue(user)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function renderReady() {
  const hook = renderHook(useAuth, { wrapper: AuthProvider })
  await act(async () => {})
  return hook
}

it('acepta el perfil autenticado sin guardar tokens ni contraseñas en Web Storage y revoca al salir', async () => {
  const { result } = await renderReady()
  await act(async () => result.current.signIn(credentials))
  expect(result.current.session?.user).toEqual(user)
  expect(JSON.stringify({ ...sessionStorage, ...localStorage })).not.toContain('token-prueba')
  expect(JSON.stringify({ ...sessionStorage, ...localStorage })).not.toContain(credentials.password)
  await act(async () => result.current.signOut())
  expect(logout).toHaveBeenCalledOnce()
  expect(result.current.session).toBeNull()
  expect(sessionStorage.getItem('easy-finanzas.signed-in')).toBeNull()
})

it('no deja una sesión parcial cuando falla el login', async () => {
  vi.mocked(login).mockRejectedValue(new Error('Servicio no disponible'))
  const { result } = await renderReady()
  await act(async () => {
    await expect(result.current.signIn(credentials)).rejects.toThrow('no disponible')
  })
  expect(result.current.session).toBeNull()
})

it('restaura desde la cookie y utiliza el perfil actual devuelto por el servidor', async () => {
  vi.mocked(refreshSession).mockResolvedValue({
    ...session('token-renovado'),
    user: { ...user, nombreCompleto: 'Nombre actualizado' },
  })
  const { result } = await renderReady()
  expect(result.current.session?.user.nombreCompleto).toBe('Nombre actualizado')
  expect(result.current.isRestoring).toBe(false)
})

it('elimina el token almacenado por la versión anterior y descarta una sesión rechazada', async () => {
  sessionStorage.setItem('easy-finanzas.session', JSON.stringify(session()))
  sessionStorage.setItem('easy-finanzas.signed-in', '1')
  const { result } = await renderReady()
  expect(result.current.session).toBeNull()
  expect(result.current.notice).toContain('Tu sesión terminó')
  expect(sessionStorage.getItem('easy-finanzas.session')).toBeNull()
})

it('renueva antes de vencer y conserva la sesión con el nuevo token', async () => {
  vi.useFakeTimers()
  const { result } = await renderReady()
  await act(async () => result.current.signIn(credentials))
  vi.mocked(refreshSession).mockImplementation(async () => session('token-renovado'))
  await act(async () => {
    vi.advanceTimersByTime(30_001)
  })
  expect(result.current.session?.accessToken).toBe('token-renovado')
})

it('cierra la sesión cuando su renovación es rechazada por el servidor', async () => {
  vi.useFakeTimers()
  const { result } = await renderReady()
  await act(async () => result.current.signIn(credentials))
  await act(async () => {
    vi.advanceTimersByTime(30_001)
  })
  expect(result.current.session).toBeNull()
  expect(result.current.notice).toContain('Tu sesión terminó')
})

it('renueva ante un 401 y reintenta la petición una sola vez con el token nuevo', async () => {
  const { result } = await renderReady()
  await act(async () => result.current.signIn(credentials))
  vi.mocked(refreshSession).mockResolvedValue(session('token-renovado'))
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response('{}', { status: 401 }))
    .mockResolvedValueOnce(new Response('{"ok":true}'))
  vi.stubGlobal('fetch', fetch)
  await act(async () => {
    await expect(apiRequest('/clientes', { accessToken: 'token-prueba' })).resolves.toEqual({
      ok: true,
    })
  })
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(new Headers(fetch.mock.calls[1][1].headers).get('Authorization')).toBe(
    'Bearer token-renovado',
  )
  expect(result.current.session?.accessToken).toBe('token-renovado')
})

it('permite reintentar la recuperación tras un fallo de conexión', async () => {
  vi.mocked(refreshSession).mockRejectedValueOnce(new Error('Sin conexión'))
  const { result } = await renderReady()
  expect(result.current.restoreError).toContain('No pudimos verificar tu sesión')
  vi.mocked(refreshSession).mockResolvedValue(session())
  act(() => result.current.retryRestore())
  await waitFor(() => expect(result.current.session?.user).toEqual(user))
  expect(result.current.restoreError).toBe('')
})

it('no informa un cierre completo si no pudo revocar en el servidor y permite reintentar', async () => {
  const { result } = await renderReady()
  await act(async () => result.current.signIn(credentials))
  vi.mocked(logout).mockRejectedValueOnce(new Error('Sin conexión'))
  await act(async () => result.current.signOut())
  expect(result.current.session).toBeNull()
  expect(result.current.restoreError).toContain('cerrar la sesión en el servidor')
  await act(async () => result.current.retryRestore())
  expect(result.current.restoreError).toBe('')
  expect(logout).toHaveBeenCalledTimes(2)
})

it('una renovación pendiente no vuelve a abrir el acceso después de salir', async () => {
  let finish!: (value: ReturnType<typeof session>) => void
  vi.mocked(refreshSession).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  const { result } = renderHook(useAuth, { wrapper: AuthProvider })
  await act(async () => result.current.signOut())
  await act(async () => finish(session()))
  expect(result.current.session).toBeNull()
})
