import type { IncomingMessage, ServerResponse } from 'node:http'

type ApiRequest = IncomingMessage & { body?: unknown }

export async function proxyApi(request: ApiRequest, response: ServerResponse) {
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  const reply = (status: number, detail: string) => {
    response.writeHead(status, { 'Content-Type': 'application/problem+json' })
    response.end(JSON.stringify({ status, detail }))
  }
  const path = new URL(request.url || '/', 'http://localhost')
  if (
    !/^\/api\/(auth\/(login|refresh|logout|me)|actividad-economica|transacciones|reportes\/(?:trabajos\.pdf|cotizaciones\/[0-9a-f-]+\.pdf)|usuarios(?:\/roles|\/[0-9a-f-]+(?:\/password)?)?|deudas(?:\/[0-9a-f-]+(?:\/(?:abonos|anular))?|\/abonos\/[0-9a-f-]+\/anular)?|tarjetas(?:\/catalogo(?:\/[0-9a-f-]+(?:\/reiniciar-gastos)?)?|\/[0-9a-f-]+(?:\/anular)?)?|(?:gastos|transferencias)(?:\/[0-9a-f-]+(?:\/anular)?)?|prestamos(?:\/[0-9a-f-]+(?:\/(?:estado|abonos|cancelar)|\/abonos\/[0-9a-f-]+\/anular)?)?|cotizaciones(?:\/[0-9a-f-]+)?|estadisticas\/(?:trabajos|resumen|clientes-con-saldo|iva\/reiniciar)|clientes(?:\/[0-9a-f-]+(?:\/estado)?)?|trabajos(?:\/siguiente-codigo|\/[0-9a-f-]+(?:\/anular)?)?|cuentas(?:\/[0-9a-f-]+(?:\/(?:estado|movimientos))?)?|abonos(?:\/[0-9a-f-]+(?:\/anular)?)?|sobres(?:\/[0-9a-f-]+(?:\/(?:depositos|retiros|movimientos))?)?)$/i.test(
      path.pathname,
    ) &&
    !/^\/api\/abonos\/por-cliente(?:\/[0-9a-f-]+\/distribucion)?$/i.test(path.pathname)
  )
    return reply(404, 'No se encontró este recurso.')
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method || ''))
    return reply(405, 'Método no permitido.')

  try {
    const target = new URL(process.env.RAILWAY_API_URL || '')
    if (
      target.protocol !== 'https:' ||
      target.username ||
      target.password ||
      target.search ||
      target.hash
    )
      throw new Error('Configuración de API inválida')
    target.pathname = target.pathname.replace(/\/$/, '').replace(/\/api$/, '') + path.pathname
    target.search = path.search
    const headers = new Headers({ Accept: 'application/json' })
    for (const name of ['authorization', 'content-type', 'origin', 'x-easyfinanzas-client']) {
      const value = request.headers[name]
      if (typeof value === 'string') headers.set(name, value)
    }
    const cookie = request.headers.cookie
      ?.split(';')
      .find((item) => item.trim().startsWith('ef.refresh='))
    if (cookie) headers.set('cookie', cookie.trim())
    // No reenvía cabeceras de proxy suministradas por el navegador.
    let body: string | undefined
    if (request.method !== 'GET') {
      if (request.body !== undefined)
        body = typeof request.body === 'string' ? request.body : JSON.stringify(request.body)
      else {
        const chunks: Buffer[] = []
        let length = 0
        for await (const chunk of request) {
          const buffer = Buffer.from(chunk)
          length += buffer.length
          if (length > 65536) return reply(413, 'La solicitud supera el tamaño permitido.')
          chunks.push(buffer)
        }
        body = Buffer.concat(chunks).toString('utf8') || undefined
      }
      if (body && Buffer.byteLength(body) > 65536)
        return reply(413, 'La solicitud supera el tamaño permitido.')
    }
    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(12000),
    })
    if (upstream.status >= 300 && upstream.status < 400)
      return reply(502, 'El servicio devolvió una respuesta inesperada.')
    for (const name of ['content-type', 'content-disposition', 'retry-after']) {
      const value = upstream.headers.get(name)
      if (value) response.setHeader(name, value)
    }
    const cookies = upstream.headers.getSetCookie()
    if (cookies.length) response.setHeader('Set-Cookie', cookies)
    response.statusCode = upstream.status
    response.end(Buffer.from(await upstream.arrayBuffer()))
  } catch {
    reply(503, 'El servicio no está disponible. Inténtalo de nuevo en unos momentos.')
  }
}
