export class ApiError extends Error {
  readonly status: number
  readonly retryAfterSeconds: number | null

  constructor(message: string, status: number, retryAfterSeconds: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.retryAfterSeconds = retryAfterSeconds
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  accessToken?: string
  body?: unknown
  responseType?: 'json' | 'blob'
  retryAuthentication?: boolean
}

let refreshAuthentication: ((token: string) => Promise<string | null>) | null = null

// Un doble clic no debe crear el mismo registro dos veces: mientras una mutación
// idéntica está en curso, la segunda llamada espera y recibe el mismo resultado.
const mutacionesEnCurso = new Map<string, Promise<unknown>>()

export function onTokenExpired(handler: (token: string) => Promise<string | null>) {
  refreshAuthentication = handler
  return () => {
    if (refreshAuthentication === handler) refreshAuthentication = null
  }
}

const unauthorizedListeners = new Set<(token: string) => void>()

export function onUnauthorized(listener: (token: string) => void) {
  unauthorizedListeners.add(listener)
  return () => {
    unauthorizedListeners.delete(listener)
  }
}

function getApiUrl() {
  // En producción, cookies HttpOnly y CSP requieren el proxy del mismo dominio.
  if (import.meta.env.PROD) return '/api'
  const configuredUrl = import.meta.env.VITE_API_URL?.trim()
  const url = configuredUrl || '/api'
  if (!url) throw new Error('No se ha configurado la conexión con el servidor.')
  return url.replace(/\/+$/, '')
}

async function readError(response: Response): Promise<string> {
  const fallback =
    response.status === 401
      ? 'Tu sesión terminó. Inicia sesión de nuevo.'
      : response.status === 429
        ? 'Se realizaron demasiados intentos. Espera un momento antes de continuar.'
        : 'No se pudo completar la solicitud. Inténtalo de nuevo.'

  try {
    const problem: unknown = await response.json()
    if (typeof problem !== 'object' || problem === null) return fallback
    const body = problem as Record<string, unknown>

    if (typeof body.errors === 'object' && body.errors !== null) {
      const messages = Object.values(body.errors)
        .flatMap((value) => (Array.isArray(value) ? value : []))
        .filter((value): value is string => typeof value === 'string')
      if (messages.length) return messages.join(' ')
    }

    if (typeof body.detail === 'string' && body.detail.trim()) return body.detail
    // Los títulos de errores genéricos de ASP.NET pueden estar en inglés.
    if (typeof body.title === 'string' && response.status !== 401) return body.title
  } catch {
    return fallback
  }

  return fallback
}

export async function apiRequest(path: string, options: RequestOptions = {}): Promise<unknown> {
  const {
    accessToken,
    body,
    headers: providedHeaders,
    signal,
    responseType = 'json',
    retryAuthentication = true,
    ...init
  } = options
  const method = (init.method ?? 'GET').toUpperCase()
  const payload = body === undefined ? undefined : JSON.stringify(body)
  const clave =
    method === 'GET' || method === 'HEAD'
      ? ''
      : `${method} ${path} ${accessToken ?? ''} ${payload ?? ''}`
  if (clave) {
    const enCurso = mutacionesEnCurso.get(clave)
    if (enCurso) return enCurso
  }
  const solicitud = ejecutar(
    path,
    {
      ...init,
      method,
      accessToken,
      headers: providedHeaders,
      signal,
      responseType,
      retryAuthentication,
    },
    payload,
  )
  if (clave) {
    mutacionesEnCurso.set(clave, solicitud)
    void solicitud
      .catch(() => undefined)
      .finally(() => {
        if (mutacionesEnCurso.get(clave) === solicitud) mutacionesEnCurso.delete(clave)
      })
  }
  return solicitud
}

async function ejecutar(
  path: string,
  options: RequestOptions,
  payload: string | undefined,
): Promise<unknown> {
  const apiUrl = getApiUrl()
  const {
    accessToken,
    headers: providedHeaders,
    signal,
    responseType = 'json',
    retryAuthentication = true,
    ...init
  } = options
  const headers = new Headers(providedHeaders)
  headers.set('Accept', responseType === 'blob' ? 'application/pdf' : 'application/json')
  if (payload !== undefined) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  headers.set('X-EasyFinanzas-Client', 'web')

  let response: Response
  try {
    response = await fetch(`${apiUrl}${path}`, {
      ...init,
      credentials: 'same-origin',
      headers,
      body: payload,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
        : AbortSignal.timeout(15_000),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error('No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.')
  }

  if (response.status === 401 && accessToken) {
    if (retryAuthentication && refreshAuthentication) {
      const token = await refreshAuthentication(accessToken)
      if (token)
        return apiRequest(path, { ...options, accessToken: token, retryAuthentication: false })
    }
    unauthorizedListeners.forEach((listener) => listener(accessToken))
  }
  if (!response.ok) {
    const retry = Number(response.headers.get('Retry-After'))
    throw new ApiError(
      await readError(response),
      response.status,
      Number.isFinite(retry) && retry > 0 ? Math.min(3600, Math.ceil(retry)) : null,
    )
  }
  if (responseType === 'blob') return response.blob()
  if (response.status === 204) return null
  try {
    return await response.json()
  } catch {
    throw new Error('El servidor devolvió una respuesta que no se pudo leer.')
  }
}
