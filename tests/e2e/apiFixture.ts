import type { Page } from '@playwright/test'
import type { Cliente } from '../../src/features/clientes/types'
import type { Cuenta, Trabajo } from '../../src/features/trabajos/types'

function calcular(cantidadHoras: number, tarifa: number, iva: number) {
  const horas = Math.trunc(cantidadHoras)
  const minutos = Math.round((cantidadHoras - horas) * 100)
  const subtotal = Math.round((horas * tarifa + (tarifa / 60) * minutos) * 100) / 100
  const montoIva = Math.round(subtotal * iva) / 100
  return { subtotal, montoIva, montoTotal: Math.round((subtotal + montoIva) * 100) / 100 }
}

export async function mockApi(page: Page, role = 'Admin') {
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    nombreCompleto: 'Ana Pruebas',
    correo: 'ana@example.test',
    rol: role,
  }
  const state = {
    expired: false,
    authenticated: false,
    clients: [] as Cliente[],
    accounts: [] as Cuenta[],
    works: [] as Trabajo[],
    ivaResetAt: null as string | null,
  }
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
      if (url.pathname === '/api/estadisticas/trabajos') {
        let items = state.works
        const search = url.searchParams.get('search')?.toLowerCase()
        if (search)
          items = items.filter((w) =>
            [w.codigoTrabajo, w.nombreCliente, w.descripcion].some((value) =>
              value?.toLowerCase().includes(search),
            ),
          )
        const estado = url.searchParams.get('estado'),
          tipo = url.searchParams.get('tipoServicio'),
          modalidad = url.searchParams.get('modalidadCobro')
        if (estado) items = items.filter((w) => w.estado === estado)
        if (tipo) items = items.filter((w) => w.tipoServicio === tipo)
        if (modalidad) items = items.filter((w) => (w.modalidadCobro ?? 'Hora') === modalidad)
        const active = items.filter((w) => w.estado !== 'Anulado')
        return route.fulfill({
          json: {
            totalTrabajos: items.length,
            conSaldo: items.filter(
              (w) => (w.estado === 'Pendiente' || w.estado === 'Parcial') && w.saldoPendiente > 0,
            ).length,
            pagados: items.filter((w) => w.estado === 'Pagado').length,
            pendientes: items.filter((w) => w.estado === 'Pendiente').length,
            parciales: items.filter((w) => w.estado === 'Parcial').length,
            anulados: items.filter((w) => w.estado === 'Anulado').length,
            facturado: active.reduce((s, w) => s + w.montoTotal, 0),
            cobrado: active.reduce((s, w) => s + w.montoAbonado, 0),
            porCobrar: active.reduce((s, w) => s + w.saldoPendiente, 0),
          },
        })
      }
      if (url.pathname === '/api/estadisticas/clientes-con-saldo') {
        const grouped = new Map<
          string,
          { clienteId: string; nombreCliente: string; totalPendiente: number }
        >()
        for (const work of state.works.filter(
          (w) => w.estado !== 'Anulado' && w.saldoPendiente > 0,
        )) {
          const row = grouped.get(work.clienteId) ?? {
            clienteId: work.clienteId,
            nombreCliente: work.nombreCliente,
            totalPendiente: 0,
          }
          row.totalPendiente += work.saldoPendiente
          grouped.set(work.clienteId, row)
        }
        const items = [...grouped.values()].sort((a, b) =>
          a.nombreCliente.localeCompare(b.nombreCliente),
        )
        const page = Number(url.searchParams.get('page') ?? 1)
        return route.fulfill({
          json: {
            items: items.slice((page - 1) * 10, page * 10),
            page,
            pageSize: 10,
            totalCount: items.length,
            totalPages: Math.ceil(items.length / 10),
          },
        })
      }
      if (url.pathname === '/api/estadisticas/iva/reiniciar' && method === 'POST') {
        if (role !== 'Admin') return route.fulfill({ status: 403, json: {} })
        if (
          typeof body?.confirmacion !== 'string' ||
          body.confirmacion.trim().toLowerCase() !== 'corte'
        )
          return route.fulfill({ status: 400, json: { detail: 'Escribe corte para confirmar.' } })
        if (body?.ivaResetAtAnterior !== state.ivaResetAt)
          return route.fulfill({
            status: 409,
            json: { detail: 'El contador de IVA ya fue reiniciado.' },
          })
        state.ivaResetAt = new Date().toISOString()
      }
      if (
        url.pathname === '/api/estadisticas/resumen' ||
        url.pathname === '/api/estadisticas/iva/reiniciar'
      ) {
        const ivaPorPagar = state.works
          .filter(
            (w) =>
              w.estado !== 'Anulado' &&
              w.porcentajeIva > 0 &&
              (!state.ivaResetAt || Date.parse(w.fechaCreacion) >= Date.parse(state.ivaResetAt)),
          )
          .reduce((s, w) => s + w.montoTotal - w.subtotal, 0)
        const totalCuentas = state.accounts
          .filter((c) => c.activa && /caja|efectivo/i.test(c.nombreCuenta))
          .reduce((s, c) => s + c.saldoActual, 0)
        return route.fulfill({
          json: {
            saldoEfectivo: state.accounts
              .filter((c) => c.activa && /caja|efectivo/i.test(c.nombreCuenta))
              .reduce((s, c) => s + c.saldoActual, 0),
            saldoBcr: 0,
            saldoBac: 0,
            saldoMutual: 0,
            totalCuentas: state.accounts
              .filter((c) => c.activa && /caja|efectivo/i.test(c.nombreCuenta))
              .reduce((s, c) => s + c.saldoActual, 0),
            totalFacturado:
              state.accounts
                .filter((c) => c.activa && /caja|efectivo/i.test(c.nombreCuenta))
                .reduce((s, c) => s + c.saldoActual, 0) +
              state.works
                .filter((w) => w.estado !== 'Anulado')
                .reduce((s, w) => s + w.saldoPendiente, 0),
            totalFacturadoSinIva:
              state.accounts
                .filter((c) => c.activa && /caja|efectivo/i.test(c.nombreCuenta))
                .reduce((s, c) => s + c.saldoActual, 0) +
              state.works
                .filter((w) => w.estado !== 'Anulado')
                .reduce((s, w) => s + w.saldoPendiente, 0) -
              state.works
                .filter((w) => w.estado !== 'Anulado')
                .reduce((s, w) => s + w.montoTotal - w.subtotal, 0),
            saldoPendienteTarjetaMutual: 0,
            prestamosPorCobrar: 0,
            porCobrarTotal: state.works
              .filter((w) => w.estado !== 'Anulado')
              .reduce((s, w) => s + w.saldoPendiente, 0),
            saldoDisponible: state.accounts
              .filter((c) => c.activa)
              .reduce((s, c) => s + c.saldoActual, 0),
            porCobrar: state.works
              .filter((w) => w.estado !== 'Anulado')
              .reduce((s, w) => s + w.saldoPendiente, 0),
            deudasPorPagar: 0,
            pagosDeudasMes: 0,
            ingresosNetosMes: state.works.reduce((s, w) => s + w.montoAbonado, 0),
            gastosMes: 0,
            periodoDesde: '2026-11-01',
            periodoHasta: '2026-11-30',
            actualizadoEn: new Date().toISOString(),
            ivaPorPagar,
            loQueTengoSinIva: totalCuentas - ivaPorPagar,
            ivaResetAt: state.ivaResetAt,
          },
        })
      }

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
      if (url.pathname.startsWith('/api/clientes/') && method === 'DELETE') {
        if (role !== 'Admin') return route.fulfill({ status: 403, json: {} })
        const id = url.pathname.split('/')[3]
        const index = state.clients.findIndex((item) => item.id === id)
        if (index === -1) return route.fulfill({ status: 404, json: {} })
        if (state.works.some((work) => work.clienteId === id))
          return route.fulfill({
            status: 409,
            json: { detail: 'Este cliente tiene historial. Puedes desactivarlo.' },
          })
        state.clients.splice(index, 1)
        return route.fulfill({ status: 204 })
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
      if (url.pathname === '/api/cuentas' && method === 'POST') {
        if (role !== 'Admin') return route.fulfill({ status: 403, json: {} })
        const nombreCuenta = String(body?.nombreCuenta ?? '').trim()
        if (!nombreCuenta)
          return route.fulfill({ status: 400, json: { detail: 'Nombre requerido.' } })
        if (
          state.accounts.some(
            (item) => item.nombreCuenta.toLowerCase() === nombreCuenta.toLowerCase(),
          )
        )
          return route.fulfill({
            status: 409,
            json: { detail: 'Ya existe una cuenta con ese nombre.' },
          })
        const cuenta: Cuenta = {
          id: crypto.randomUUID(),
          nombreCuenta,
          saldoActual: 0,
          activa: true,
        }
        state.accounts.push(cuenta)
        return route.fulfill({ status: 201, json: cuenta })
      }
      if (url.pathname === '/api/cuentas') {
        const activa = url.searchParams.get('activa')
        const items = [...state.accounts]
          .filter((item) => activa === null || item.activa === (activa === 'true'))
          .sort((a, b) => a.nombreCuenta.localeCompare(b.nombreCuenta))
        return route.fulfill({ json: items })
      }
      if (url.pathname === '/api/trabajos/siguiente-codigo') {
        let max = 0
        for (const trabajo of state.works) {
          const match = /^TRB-(\d+)$/.exec(trabajo.codigoTrabajo)
          if (match) max = Math.max(max, Number(match[1]))
        }
        return route.fulfill({
          json: { codigoSugerido: `TRB-${String(max + 1).padStart(4, '0')}` },
        })
      }
      if (url.pathname === '/api/trabajos' && method === 'POST') {
        const codigo = String(body?.codigoTrabajo ?? '').toUpperCase()
        if (state.works.some((item) => item.codigoTrabajo === codigo))
          return route.fulfill({ status: 409, json: {} })
        const cliente = state.clients.find((item) => item.id === body?.clienteId)
        if (!cliente) return route.fulfill({ status: 400, json: {} })
        const cuenta = state.accounts.find((item) => item.id === body?.cuentaId)
        if (body?.pagadoInmediato && (!cuenta || !cuenta.activa))
          return route.fulfill({ status: 400, json: {} })
        const cantidadHoras = Number(body?.cantidadHoras)
        const { subtotal, montoTotal } = calcular(
          cantidadHoras,
          Number(body?.tarifaPorHora),
          Number(body?.porcentajeIva ?? 0),
        )
        const pagadoInmediato = Boolean(body?.pagadoInmediato)
        const ahora = new Date().toISOString()
        const trabajo: Trabajo = {
          id: crypto.randomUUID(),
          codigoTrabajo: codigo,
          clienteId: cliente.id,
          nombreCliente: cliente.nombreCompleto,
          cuentaId: pagadoInmediato ? (cuenta?.id ?? null) : null,
          nombreCuenta: pagadoInmediato ? (cuenta?.nombreCuenta ?? null) : null,
          tipoServicio: body?.tipoServicio === 'Vagoneta' ? 'Vagoneta' : 'BackHoe',
          fechaTrabajo: String(body?.fechaTrabajo),
          cantidadHoras,
          tarifaPorHora: Number(body?.tarifaPorHora),
          subtotal,
          porcentajeIva: Number(body?.porcentajeIva ?? 0),
          montoTotal,
          montoAbonado: pagadoInmediato ? montoTotal : 0,
          saldoPendiente: pagadoInmediato ? 0 : montoTotal,
          descripcion: typeof body?.descripcion === 'string' ? body.descripcion : null,
          pagadoInmediato,
          estado: pagadoInmediato ? 'Pagado' : 'Pendiente',
          fechaCreacion: ahora,
          fechaActualizacion: ahora,
          fechaAnulacion: null,
          motivoAnulacion: null,
        }
        state.works.push(trabajo)
        if (pagadoInmediato && cuenta)
          cuenta.saldoActual = Math.round((cuenta.saldoActual + montoTotal) * 100) / 100
        return route.fulfill({ status: 201, json: trabajo })
      }
      if (
        url.pathname.startsWith('/api/trabajos/') &&
        url.pathname.endsWith('/anular') &&
        method === 'PATCH'
      ) {
        if (role !== 'Admin') return route.fulfill({ status: 403, json: {} })
        const trabajo = state.works.find((item) => item.id === url.pathname.split('/')[3])
        if (!trabajo) return route.fulfill({ status: 404, json: {} })
        if (trabajo.estado === 'Anulado' || trabajo.montoAbonado > 0)
          return route.fulfill({ status: 409, json: {} })
        trabajo.estado = 'Anulado'
        trabajo.fechaAnulacion = new Date().toISOString()
        trabajo.motivoAnulacion = String(body?.motivo ?? '')
        trabajo.fechaActualizacion = trabajo.fechaAnulacion
        return route.fulfill({ json: trabajo })
      }
      if (url.pathname.startsWith('/api/trabajos/') && method === 'DELETE') {
        if (role !== 'Admin') return route.fulfill({ status: 403, json: {} })
        const index = state.works.findIndex((item) => item.id === url.pathname.split('/')[3])
        if (index === -1) return route.fulfill({ status: 404, json: {} })
        const work = state.works[index]
        if (
          work.estado !== 'Pendiente' ||
          work.montoAbonado > 0 ||
          work.pagadoInmediato ||
          work.tieneHistorialAbonos
        )
          return route.fulfill({
            status: 409,
            json: { detail: 'El trabajo tiene historial y no se puede eliminar.' },
          })
        state.works.splice(index, 1)
        return route.fulfill({ status: 204 })
      }
      if (url.pathname.startsWith('/api/trabajos/') && method === 'PUT') {
        const trabajo = state.works.find((item) => item.id === url.pathname.split('/')[3])
        if (!trabajo) return route.fulfill({ status: 404, json: {} })
        if (trabajo.estado === 'Anulado') return route.fulfill({ status: 409, json: {} })
        const codigo = String(body?.codigoTrabajo ?? trabajo.codigoTrabajo).toUpperCase()
        if (state.works.some((item) => item.id !== trabajo.id && item.codigoTrabajo === codigo))
          return route.fulfill({ status: 409, json: {} })
        if (trabajo.montoAbonado > 0) {
          trabajo.descripcion = typeof body?.descripcion === 'string' ? body.descripcion : null
        } else {
          const cliente = state.clients.find((item) => item.id === body?.clienteId)
          if (!cliente) return route.fulfill({ status: 400, json: {} })
          const cantidadHoras = Number(body?.cantidadHoras)
          const { subtotal, montoTotal } = calcular(
            cantidadHoras,
            Number(body?.tarifaPorHora),
            Number(body?.porcentajeIva ?? 0),
          )
          Object.assign(trabajo, {
            codigoTrabajo: codigo,
            clienteId: cliente.id,
            nombreCliente: cliente.nombreCompleto,
            tipoServicio: body?.tipoServicio === 'Vagoneta' ? 'Vagoneta' : 'BackHoe',
            fechaTrabajo: String(body?.fechaTrabajo),
            cantidadHoras,
            tarifaPorHora: Number(body?.tarifaPorHora),
            subtotal,
            porcentajeIva: Number(body?.porcentajeIva ?? 0),
            montoTotal,
            saldoPendiente: montoTotal,
            descripcion: typeof body?.descripcion === 'string' ? body.descripcion : null,
          })
        }
        trabajo.fechaActualizacion = new Date().toISOString()
        return route.fulfill({ json: trabajo })
      }
      if (url.pathname === '/api/trabajos') {
        let items = [...state.works]
        if (url.searchParams.get('excluirAnulados') === 'true')
          items = items.filter((item) => item.estado !== 'Anulado')
        const search = url.searchParams.get('search')?.toLowerCase()
        if (search)
          items = items.filter((item) =>
            [item.codigoTrabajo, item.nombreCliente, item.descripcion].some((field) =>
              field?.toLowerCase().includes(search),
            ),
          )
        const estado = url.searchParams.get('estado')
        if (estado) items = items.filter((item) => item.estado === estado)
        const tipoServicio = url.searchParams.get('tipoServicio')
        if (tipoServicio) items = items.filter((item) => item.tipoServicio === tipoServicio)
        const modalidadCobro = url.searchParams.get('modalidadCobro')
        if (modalidadCobro)
          items = items.filter((item) => (item.modalidadCobro ?? 'Hora') === modalidadCobro)
        items.sort((a, b) => b.fechaCreacion.localeCompare(a.fechaCreacion))
        const pageNumber = Number(url.searchParams.get('page') || 1)
        const pageSize = Number(url.searchParams.get('pageSize') || 10)
        return route.fulfill({
          json: {
            items: items.slice((pageNumber - 1) * pageSize, pageNumber * pageSize),
            page: pageNumber,
            pageSize,
            totalCount: items.length,
            totalPages: Math.ceil(items.length / pageSize),
            totalSubtotal: items
              .filter((w) => w.estado !== 'Anulado')
              .reduce((s, w) => s + w.subtotal, 0),
            totalIva: items
              .filter((w) => w.estado !== 'Anulado')
              .reduce((s, w) => s + w.montoTotal - w.subtotal, 0),
            totalFacturado: items
              .filter((w) => w.estado !== 'Anulado')
              .reduce((s, w) => s + w.montoTotal, 0),
            totalPendiente: items
              .filter((w) => w.estado !== 'Anulado')
              .reduce((s, w) => s + w.saldoPendiente, 0),
            gananciasDelPeriodo:
              Math.round(items.reduce((total, item) => total + item.montoAbonado, 0) * 100) / 100,
            totalHoras:
              Math.round(
                items.reduce((total, item) => {
                  const horas = Math.trunc(item.cantidadHoras)
                  const minutos = Math.round((item.cantidadHoras - horas) * 100)
                  return total + horas + minutos / 60
                }, 0) * 100,
              ) / 100,
            horasPorServicio: items.reduce<Record<string, number>>((acc, item) => {
              const horas = Math.trunc(item.cantidadHoras)
              const minutos = Math.round((item.cantidadHoras - horas) * 100)
              acc[item.tipoServicio] =
                Math.round(((acc[item.tipoServicio] ?? 0) + horas + minutos / 60) * 100) / 100
              return acc
            }, {}),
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
