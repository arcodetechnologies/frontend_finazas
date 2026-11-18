import { proxyApi } from '../server/proxyApi.js'

type ApiRequest = Parameters<typeof proxyApi>[0] & {
  query?: Record<string, string | string[] | undefined>
}

export default function handler(request: ApiRequest, response: Parameters<typeof proxyApi>[1]) {
  const path = new URL(request.url || '/', 'http://localhost')
  const route = request.query?.__ef_api_path ?? path.searchParams.get('__ef_api_path')
  // Vercel puede conservar la URL pública o entregar el destino de la reescritura.
  if (path.pathname === '/api/proxy' && typeof route === 'string') path.pathname = `/api/${route}`
  path.searchParams.delete('__ef_api_path')
  request.url = path.pathname + path.search
  return proxyApi(request, response)
}
