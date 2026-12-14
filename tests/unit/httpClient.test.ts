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

  it('no envía dos veces la misma mutación cuando se hace doble clic', async () => {
    let resolver: (value: Response) => void = () => undefined
    const fetch = vi.fn().mockReturnValue(
      new Promise<Response>((resolve) => {
        resolver = resolve
      }),
    )
    vi.stubGlobal('fetch', fetch)
    const opciones = { accessToken: 'token-prueba', method: 'POST', body: { nombre: 'Ana' } }
    const primera = apiRequest('/clientes', opciones)
    const segunda = apiRequest('/clientes', opciones)
    resolver(new Response(JSON.stringify({ id: 'cliente-1' }), { status: 201 }))
    await expect(primera).resolves.toEqual({ id: 'cliente-1' })
    await expect(segunda).resolves.toEqual({ id: 'cliente-1' })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('permite repetir la misma mutación después de que termina', async () => {
    const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ ok: true })))
    vi.stubGlobal('fetch', fetch)
    await apiRequest('/clientes', { method: 'POST', body: { nombre: 'Ana' } })
    await apiRequest('/clientes', { method: 'POST', body: { nombre: 'Ana' } })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('nunca comparte lecturas simultáneas', async () => {
    const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ ok: true })))
    vi.stubGlobal('fetch', fetch)
    await Promise.all([apiRequest('/clientes'), apiRequest('/clientes')])
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('rechaza respuestas de error sin JSON con un mensaje comprensible', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Proxy unavailable', { status: 503 })),
    )
    await expect(apiRequest('/clientes')).rejects.toBeInstanceOf(ApiError)
  })
})
