import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiRequest, ApiError } from '../../src/shared/api/httpClient'

afterEach(() => vi.unstubAllGlobals())

describe('cliente HTTP', () => {
  it('envía el token y serializa el cuerpo de una petición autenticada', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })))
    vi.stubGlobal('fetch', fetch)
    await apiRequest('/clientes', {
      accessToken: 'token-prueba',
      method: 'POST',
      body: { nombre: 'Ana' },
    })
    const options = fetch.mock.calls[0][1] as RequestInit
    expect(new Headers(options.headers).get('Authorization')).toBe('Bearer token-prueba')
    expect(JSON.parse(options.body as string)).toEqual({ nombre: 'Ana' })
  })

  it('muestra los errores por campo antes que el título genérico', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            title: 'Bad Request',
            errors: { Telefono: ['El teléfono no es válido.'] },
          }),
          { status: 400 },
        ),
      ),
    )
    await expect(apiRequest('/clientes')).rejects.toMatchObject({
      status: 400,
      message: 'El teléfono no es válido.',
    })
  })

  it('conserva la cancelación y traduce los errores de conexión', async () => {
    const cancelled = new DOMException('Cancelada', 'AbortError')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(cancelled))
    const controller = new AbortController()
    controller.abort()
    await expect(apiRequest('/clientes', { signal: controller.signal })).rejects.toBe(cancelled)
    await expect(apiRequest('/clientes')).rejects.toThrow('No pudimos conectar con el servidor.')
  })

  it('rechaza respuestas de error sin JSON con un mensaje comprensible', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Proxy unavailable', { status: 503 })),
    )
    await expect(apiRequest('/clientes')).rejects.toBeInstanceOf(ApiError)
  })
})
