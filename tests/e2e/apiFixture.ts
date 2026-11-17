import type { Page } from '@playwright/test'
import type { Cliente } from '../../src/features/clientes/types'

export async function mockApi(page: Page, role = 'Admin') {
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    nombreCompleto: 'Ana Pruebas',
    correo: 'ana@example.test',
    rol: role,
  }
  const state = { expired: false, authenticated: false, clients: [] as Cliente[] }
  const session = () => ({
    accessToken: 'token-e2e',
    expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    user,
  })

  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      const method = request.method()
      const body = request.postDataJSON() as Record<string, unknown> | null
      if (url.pathname === '/api/auth/logout') {
        state.authenticated = false
        return route.fulfill({ status: 204 })
      }
      if (url.pathname === '/api/auth/refresh')
        return state.authenticated && !state.expired
          ? route.fulfill({ json: session() })
          : route.fulfill({ status: 401, json: {} })
      if (url.pathname === '/api/auth/login') {
        if (body?.password !== 'PruebaCorrecta123')
          return route.fulfill({
            status: 401,
            json: { detail: 'El correo o la contraseña no son válidos.' },
          })
        state.authenticated = true
        return route.fulfill({ json: session() })
      }
      if (state.expired) return route.fulfill({ status: 401, json: {} })
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: user })
      if (url.pathname === '/api/clientes' && method === 'POST') {
        const cliente = {
          ...body,
          id: crypto.randomUUID(),
          telefono: '+506' + String(body?.telefono).replace(/\D/g, '').slice(-8),
          activo: true,
        } as unknown as Cliente
        state.clients.push(cliente)
        return route.fulfill({ status: 201, json: cliente })
      }
      if (url.pathname.startsWith('/api/clientes/') && ['PUT', 'PATCH'].includes(method)) {
        if (method === 'PATCH' && role !== 'Admin') return route.fulfill({ status: 403, json: {} })
        const cliente = state.clients.find((item) => item.id === url.pathname.split('/')[3])
        if (!cliente) return route.fulfill({ status: 404, json: {} })
        Object.assign(cliente, body)
        return route.fulfill({ json: cliente })
      }
      if (url.pathname === '/api/clientes') {
        let items = [...state.clients].sort((a, b) =>
          a.nombreCompleto.localeCompare(b.nombreCompleto),
        )
        if (url.searchParams.has('activo'))
          items = items.filter(
            (item) => item.activo === (url.searchParams.get('activo') === 'true'),
          )
        const search = url.searchParams.get('search')?.toLowerCase()
        if (search)
          items = items.filter((item) =>
            [item.nombreCompleto, item.telefono, item.correo].some((field) =>
              field?.toLowerCase().includes(search),
            ),
          )
        const pageNumber = Number(url.searchParams.get('page') || 1)
        const pageSize = Number(url.searchParams.get('pageSize') || 10)
        return route.fulfill({
          json: {
            items: items.slice((pageNumber - 1) * pageSize, pageNumber * pageSize),
            page: pageNumber,
            pageSize,
            totalCount: items.length,
            totalPages: Math.ceil(items.length / pageSize),
          },
        })
      }
      return route.fulfill({ status: 404, json: {} })
    },
  )
  return state
}

export async function signIn(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('ana@example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaCorrecta123')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await page.waitForURL('**/dashboard')
}
