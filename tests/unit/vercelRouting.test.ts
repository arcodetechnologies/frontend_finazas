import { readFileSync } from 'node:fs'
import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { afterEach, expect, it, vi } from 'vitest'
import handler from '../../api/proxy'
import { apiRequest } from '../../src/shared/api/httpClient'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

const id = '12345678-1234-1234-1234-123456789abc'

it('en producción usa el proxy del mismo dominio aunque VITE_API_URL apunte a Railway', async () => {
  vi.stubEnv('PROD', true)
  vi.stubEnv('VITE_API_URL', 'https://backend.example.test')
  const fetch = vi.fn().mockResolvedValue(new Response('{}'))
  vi.stubGlobal('fetch', fetch)
  await apiRequest('/auth/refresh', { method: 'POST' })
  expect(fetch.mock.calls[0][0]).toBe('/api/auth/refresh')
  expect(fetch.mock.calls[0][1].credentials).toBe('same-origin')
})

it.each([
  ['POST', 'auth/refresh'],
  ['POST', 'auth/login'],
  ['GET', 'auth/me'],
  ['GET', `cuentas/${id}/movimientos`],
  ['GET', 'sobres'],
  ['POST', `sobres/${id}/depositos`],
  ['GET', 'estadisticas/clientes-con-saldo'],
  ['POST', 'estadisticas/iva/reiniciar'],
  ['POST', 'abonos/por-cliente'],
  ['GET', `abonos/por-cliente/${id}/distribucion`],
  ['POST', `deudas/${id}/abonos`],
  ['POST', `prestamos/${id}/abonos/${id}/anular`],
  ['GET', `reportes/cotizaciones/${id}.pdf`],
])('la reescritura de Vercel alcanza el proxy para %s /api/%s', async (method, route) => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'))
  expect(config.rewrites[0]).toEqual({
    source: '/api/:path*',
    destination: '/api/proxy?__ef_api_path=:path*',
  })
  expect(config.functions['api/proxy.ts'].maxDuration).toBeGreaterThan(12)
  vi.stubEnv('RAILWAY_API_URL', 'https://api.example.test')
  const fetch = vi.fn().mockImplementation(
    async () =>
      new Response('{}', {
        status: 401,
        headers: { 'Content-Type': 'application/problem+json' },
      }),
  )
  vi.stubGlobal('fetch', fetch)
  for (const originalUrl of [true, false]) {
    const req = new IncomingMessage(new Socket()) as Parameters<typeof handler>[0]
    req.method = method
    req.url = originalUrl
      ? `/api/${route}?page=2&search=material%20rojo`
      : `/api/proxy?__ef_api_path=${encodeURIComponent(route)}&page=2&search=material%20rojo`
    req.query = { __ef_api_path: route, page: '2', search: 'material rojo' }
    req.body = method === 'POST' ? {} : undefined
    req.headers = { origin: 'https://app.example.test', 'x-easyfinanzas-client': 'web' }
    const res = new ServerResponse(req)
    vi.spyOn(res, 'end').mockImplementation(() => res)
    await handler(req, res)
    const [target, options] = fetch.mock.lastCall!
    expect(String(target)).toBe(`https://api.example.test/api/${route}?page=2&search=material+rojo`)
    expect(options.method).toBe(method)
    expect(new Headers(options.headers).get('origin')).toBe('https://app.example.test')
    expect(res.statusCode).toBe(401)
  }
})

it('una ruta externa inyectada en la reescritura se rechaza sin enviar solicitudes', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const req = new IncomingMessage(new Socket()) as Parameters<typeof handler>[0]
  req.method = 'GET'
  req.url = '/api/proxy'
  req.query = { __ef_api_path: 'https://attacker.example.test/private' }
  const res = new ServerResponse(req)
  vi.spyOn(res, 'end').mockImplementation(() => res)
  await handler(req, res)
  expect(res.statusCode).toBe(404)
  expect(fetch).not.toHaveBeenCalled()
})

it('Vercel entrega la ruta de Sobres al enrutador SPA al recargarla', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'))
  expect(config.rewrites).toContainEqual({ source: '/sobres', destination: '/index.html' })
})
