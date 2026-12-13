import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { afterEach, expect, it, vi } from 'vitest'
import { proxyApi } from '../../server/proxyApi'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function request(path = '/api/auth/refresh') {
  const req = new IncomingMessage(new Socket()) as IncomingMessage & { body?: unknown }
  req.url = path
  req.method = 'POST'
  req.body = {}
  const res = new ServerResponse(req)
  vi.spyOn(res, 'end').mockImplementation(() => res)
  return { req, res }
}

it('el proxy transmite la cookie HttpOnly y Retry-After, protege otras cookies y descarta IPs enviadas por el cliente', async () => {
  vi.stubEnv('RAILWAY_API_URL', 'https://api.example.test')
  const upstream = new Response('{}', {
    status: 429,
    headers: {
      'Set-Cookie': 'ef.refresh=rotated; HttpOnly; Secure; SameSite=Strict; Path=/api/auth',
      'Retry-After': '30',
      'Content-Type': 'application/json',
    },
  })
  const fetch = vi.fn().mockResolvedValue(upstream)
  vi.stubGlobal('fetch', fetch)
  const { req, res } = request()
  req.headers = {
    cookie: 'unrelated=private; ef.refresh=original',
    'x-forwarded-for': 'spoofed',
    'x-easyfinanzas-client': 'web',
  }
  await proxyApi(req, res)
  const options = fetch.mock.calls[0][1] as RequestInit
  const headers = new Headers(options.headers)
  expect(headers.get('cookie')).toBe('ef.refresh=original')
  expect(headers.has('x-forwarded-for')).toBe(false)
  expect(String(fetch.mock.calls[0][0])).toBe('https://api.example.test/api/auth/refresh')
  expect(res.statusCode).toBe(429)
  expect(res.getHeader('Retry-After')).toBe('30')
  expect(res.getHeader('Set-Cookie')).toEqual([
    'ef.refresh=rotated; HttpOnly; Secure; SameSite=Strict; Path=/api/auth',
  ])
  expect(res.getHeader('Cache-Control')).toBe('no-store')
})

it('rechaza rutas ajenas a la API sin convertir el servidor en un proxy abierto', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const { req, res } = request('/api/https://attacker.example.test')
  await proxyApi(req, res)
  expect(res.statusCode).toBe(404)
  expect(fetch).not.toHaveBeenCalled()
})

it('rechaza destinos inseguros y cuerpos demasiado grandes sin revelar configuración', async () => {
  vi.stubEnv('RAILWAY_API_URL', 'http://api.example.test')
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const first = request()
  await proxyApi(first.req, first.res)
  expect(first.res.statusCode).toBe(503)
  vi.stubEnv('RAILWAY_API_URL', 'https://api.example.test')
  const second = request('/api/auth/login')
  second.req.body = 'x'.repeat(65537)
  await proxyApi(second.req, second.res)
  expect(second.res.statusCode).toBe(413)
  expect(fetch).not.toHaveBeenCalled()
})

it('permite las rutas de trabajos y cuentas y bloquea variantes no previstas', async () => {
  vi.stubEnv('RAILWAY_API_URL', 'https://api.example.test')
  const fetch = vi.fn().mockImplementation(
    async () =>
      new Response('{}', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  )
  vi.stubGlobal('fetch', fetch)
  const permitidas = [
    '/api/trabajos',
    '/api/trabajos/siguiente-codigo',
    '/api/trabajos/00000000-0000-4000-8000-000000000001',
    '/api/trabajos/00000000-0000-4000-8000-000000000001/anular',
    '/api/cuentas',
    '/api/cuentas/00000000-0000-4000-8000-000000000001',
    '/api/cuentas/00000000-0000-4000-8000-000000000001/estado',
    '/api/cuentas/00000000-0000-4000-8000-000000000001/movimientos',
    '/api/abonos',
    '/api/abonos/por-cliente',
    '/api/abonos/por-cliente/00000000-0000-4000-8000-000000000001/distribucion?montoAbono=12000',
    '/api/estadisticas/trabajos',
    '/api/estadisticas/resumen',
    '/api/estadisticas/clientes-con-saldo?page=2',
    '/api/estadisticas/iva/reiniciar',
    '/api/abonos/00000000-0000-4000-8000-000000000001',
    '/api/abonos/00000000-0000-4000-8000-000000000001/anular',
    '/api/sobres',
    '/api/sobres/00000000-0000-4000-8000-000000000001/depositos',
    '/api/sobres/00000000-0000-4000-8000-000000000001/retiros',
    '/api/sobres/00000000-0000-4000-8000-000000000001/movimientos',
    '/api/sobres/00000000-0000-4000-8000-000000000001',
  ]
  for (const path of permitidas) {
    const { req, res } = request(path)
    await proxyApi(req, res)
    expect(res.statusCode, path).toBe(200)
  }
  expect(fetch).toHaveBeenCalledTimes(permitidas.length)

  const bloqueadas = [
    '/api/trabajos/xyz',
    '/api/trabajos/00000000-0000-4000-8000-000000000001/otro',
    '/api/cuentas/xyz',
    '/api/cuentas/00000000-0000-4000-8000-000000000001/saldo',
    '/api/abonos/00000000-0000-4000-8000-000000000001/editar',
    '/api/abonos/por-cliente/xyz/distribucion',
    '/api/abonos/por-cliente/00000000-0000-4000-8000-000000000001',
    '/api/abonos/por-cliente/00000000-0000-4000-8000-000000000001/otra',
    '/api/abonos/por-cliente/00000000-0000-4000-8000-000000000001/distribucion/extra',
  ]
  for (const path of bloqueadas) {
    const { req, res } = request(path)
    await proxyApi(req, res)
    expect(res.statusCode, path).toBe(404)
  }
  expect(fetch).toHaveBeenCalledTimes(permitidas.length)
})

it.each([
  '/api/gastos',
  '/api/transferencias',
  '/api/transacciones',
  '/api/deudas',
  '/api/deudas/12345678-1234-1234-1234-123456789abc/abonos',
  '/api/deudas/abonos/12345678-1234-1234-1234-123456789abc/anular',
  '/api/prestamos',
  '/api/prestamos/12345678-1234-1234-1234-123456789abc',
  '/api/prestamos/12345678-1234-1234-1234-123456789abc/abonos',
  '/api/prestamos/12345678-1234-1234-1234-123456789abc/abonos/12345678-1234-1234-1234-123456789abc/anular',
  '/api/prestamos/12345678-1234-1234-1234-123456789abc/cancelar',
  '/api/gastos/12345678-1234-1234-1234-123456789abc',
  '/api/transferencias/12345678-1234-1234-1234-123456789abc',
  '/api/tarjetas/12345678-1234-1234-1234-123456789abc',
  '/api/tarjetas',
  '/api/tarjetas/catalogo',
  '/api/tarjetas/catalogo/12345678-1234-1234-1234-123456789abc',
  '/api/tarjetas/catalogo/12345678-1234-1234-1234-123456789abc/reiniciar-gastos',
  '/api/cotizaciones',
  '/api/usuarios/roles',
  '/api/actividad-economica',
  '/api/reportes/trabajos.pdf',
  '/api/reportes/cotizaciones/12345678-1234-1234-1234-123456789abc.pdf',
])('el proxy permite el módulo financiero %s', async (path) => {
  vi.stubEnv('RAILWAY_API_URL', 'https://api.example.test')
  const fetch = vi
    .fn()
    .mockResolvedValue(new Response('{}', { headers: { 'Content-Type': 'application/json' } }))
  vi.stubGlobal('fetch', fetch)
  const { req, res } = request(path)
  await proxyApi(req, res)
  expect(fetch).toHaveBeenCalledOnce()
  expect(res.statusCode).toBe(200)
})

it('reenvía DELETE de clientes y conserva la respuesta 204 para Vercel', async () => {
  vi.stubEnv('RAILWAY_API_URL', 'https://api.example.test')
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetch)
  const { req, res } = request('/api/clientes/12345678-1234-1234-1234-123456789abc')
  req.method = 'DELETE'
  req.body = ''
  req.headers.authorization = 'Bearer test-token'
  await proxyApi(req, res)
  expect(fetch).toHaveBeenCalledOnce()
  const options = fetch.mock.calls[0][1] as RequestInit
  expect(options.method).toBe('DELETE')
  expect(new Headers(options.headers).get('authorization')).toBe('Bearer test-token')
  expect(res.statusCode).toBe(204)
  expect(res.end).toHaveBeenCalledWith(Buffer.alloc(0))
})
