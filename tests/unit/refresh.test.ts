import { afterEach, expect, it, vi } from 'vitest'
import { refreshSession } from '../../src/features/auth/api/authApi'

afterEach(() => vi.unstubAllGlobals())

it('peticiones simultáneas comparten una renovación y envían la cookie por el mismo origen', async () => {
  const fetch = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        accessToken: 'token',
        expiresAt: new Date(Date.now() + 60000).toISOString(),
        user: { id: '1', nombreCompleto: 'Ana', correo: 'ana@example.test', rol: 'Admin' },
      }),
    ),
  )
  vi.stubGlobal('fetch', fetch)
  const first = refreshSession()
  const second = refreshSession()
  expect(first).toBe(second)
  await Promise.all([first, second])
  expect(fetch).toHaveBeenCalledOnce()
  const options = fetch.mock.calls[0][1] as RequestInit
  expect(options.credentials).toBe('same-origin')
  expect(new Headers(options.headers).get('X-EasyFinanzas-Client')).toBe('web')
})
