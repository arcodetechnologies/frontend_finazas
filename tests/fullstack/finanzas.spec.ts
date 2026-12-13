import { expect, test, type Locator, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'

test.setTimeout(60000)
async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const response = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = (await (await response).json()) as { accessToken: string }
  await expect(page).toHaveURL(/\/dashboard$/)
  return { Authorization: `Bearer ${accessToken}` }
}
async function navegar(page: Page, name: string) {
  const more = page.locator('.mobile-more')
  const mobile = await more.isVisible()
  if (mobile && (await more.getAttribute('open')) === null) await more.locator('summary').click()
  await page
    .locator(mobile ? '.mobile-navigation' : '.sidebar-nav')
    .getByRole('link', { name, exact: true })
    .click()
}
async function create(page: Page, path: string, headers: Record<string, string>, data: unknown) {
  const r = await page.request.post(`/api/${path}`, { headers, data })
  expect(r.status(), await r.text()).toBe(201)
  return (await r.json()) as { id: string }
}
async function abrirNuevo(page: Page) {
  await page.locator('#nuevo-registro').click()
  await expect(page.getByRole('dialog')).toBeVisible()
}
async function guardarModal(page: Page, button: string, path: string) {
  const response = page.waitForResponse(
    (r) => new URL(r.url()).pathname === `/api/${path}` && r.request().method() === 'POST',
  )
  await page.getByRole('dialog').getByRole('button', { name: button, exact: true }).click()
  const r = await response
  expect(r.status(), await r.text()).toBe(201)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  return (await r.json()) as { id: string }
}
async function filtrar(page: Page, text: string) {
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(text)
  await expect(page.getByText('Cargando registros…', { exact: true })).not.toBeVisible()
}
async function ver(page: Page, id: string) {
  await page.getByRole('button', { name: `Ver detalle del registro ${id}`, exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}
async function anular(
  page: Page,
  label: string | RegExp,
  confirmLabel = 'Confirmar anulación',
  scope: Page | Locator = page,
) {
  await scope
    .getByRole('button', typeof label === 'string' ? { name: label, exact: true } : { name: label })
    .click()
  await page.getByLabel(/Motivo de anulación/).fill('Corrección de prueba integrada')
  const response = page.waitForResponse(
    (r) => r.url().endsWith('/anular') && r.request().method() === 'PATCH',
  )
  await page.getByRole('button', { name: confirmLabel, exact: true }).click()
  expect((await response).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
async function accesibilidad(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    results.violations.map((x) => ({
      id: x.id,
      nodes: x.nodes.map((n) => ({ target: n.target, details: n.failureSummary })),
    })),
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

test('tesorería y deudas registran y revierten movimientos manteniendo los saldos', async ({
  page,
}) => {
  const headers = await login(page),
    unique = crypto.randomUUID().slice(0, 8),
    hoy = fechaHoyCostaRica()
  const a = await create(page, 'cuentas', headers, {
    nombreCuenta: `Caja tesorería ${unique}`,
    montoInicial: 1000,
  })
  const b = await create(page, 'cuentas', headers, {
    nombreCuenta: `Banco tesorería ${unique}`,
    montoInicial: 100,
  })
  await navegar(page, 'Transferencias')
  await abrirNuevo(page)
  await page.getByLabel('Cuenta de origen *', { exact: true }).selectOption(a.id)
  await page.getByLabel('Cuenta de destino *', { exact: true }).selectOption(b.id)
  await page.getByLabel('Monto (₡) *', { exact: true }).fill('300')
  await page.getByLabel('Referencia o motivo (opcional)').fill(`Traslado ${unique}`)
  const transfer = await guardarModal(page, 'Transferir fondos', 'transferencias')
  await navegar(page, 'Gastos')
  await abrirNuevo(page)
  await page.getByLabel('Concepto *', { exact: true }).fill(`Combustible ${unique}`)
  await page.getByLabel('Categoría *', { exact: true }).selectOption('Familia')
  await page.getByLabel('Cuenta de pago *', { exact: true }).selectOption(a.id)
  await page.getByLabel('Monto (₡) *', { exact: true }).fill('200')
  const expense = await guardarModal(page, 'Guardar gasto', 'gastos')
  await page
    .getByRole('combobox', { name: 'Filtrar por categoría', exact: true })
    .selectOption('Familia')
  await filtrar(page, `Combustible ${unique}`)
  await expect(page.getByRole('row').filter({ hasText: `Combustible ${unique}` })).toContainText(
    'Familia',
  )
  await accesibilidad(page)
  await navegar(page, 'Deudas por pagar')
  await abrirNuevo(page)
  await page.getByLabel('Acreedor *', { exact: true }).fill(`Proveedor ${unique}`)
  await page.getByLabel('Monto original (₡) *', { exact: true }).fill('800')
  const debt = await guardarModal(page, 'Guardar deuda', 'deudas')
  await filtrar(page, `Proveedor ${unique}`)
  await page
    .getByRole('button', { name: `Registrar pago de deuda ${debt.id}`, exact: true })
    .click()
  await expect(
    page.getByRole('dialog', { name: 'Registrar pago de deuda', exact: true }),
  ).toContainText(`Proveedor ${unique}`)
  await page.getByLabel('Cuenta de pago *', { exact: true }).selectOption(a.id)
  await page.getByLabel('Monto (₡) *', { exact: true }).fill('300')
  await guardarModal(page, 'Registrar pago de deuda', `deudas/${debt.id}/abonos`)
  await expect(page.getByRole('cell', { name: 'Parcial', exact: true })).toBeVisible()
  await ver(page, debt.id)
  await anular(page, /^Anular pago/, 'Sí, anular pago', page.getByRole('dialog'))
  await navegar(page, 'Transferencias')
  await filtrar(page, `Traslado ${unique}`)
  await ver(page, transfer.id)
  await anular(page, 'Anular transferencia', 'Sí, anular transferencia', page.getByRole('dialog'))
  await navegar(page, 'Gastos')
  await filtrar(page, `Combustible ${unique}`)
  await ver(page, expense.id)
  await anular(page, 'Anular gasto', 'Sí, anular gasto', page.getByRole('dialog'))
  const accounts = (await (await page.request.get('/api/cuentas', { headers })).json()) as {
    id: string
    saldoActual: number
  }[]
  expect(accounts.find((x) => x.id === a.id)?.saldoActual).toBe(1000)
  expect(accounts.find((x) => x.id === b.id)?.saldoActual).toBe(100)
  await navegar(page, 'Transacciones')
  await page.getByLabel('Filtrar por cuenta', { exact: true }).selectOption(a.id)
  await expect(
    page.getByRole('cell', { name: `Caja tesorería ${unique}`, exact: true }).first(),
  ).toBeVisible()
  await accesibilidad(page)
  const entries = await page.request.get(
    `/api/transacciones?cuentaId=${a.id}&fechaDesde=${hoy}&fechaHasta=${hoy}`,
    { headers },
  )
  expect(entries.status()).toBe(200)
  expect(((await entries.json()) as { totalCount: number }).totalCount).toBe(7)
})

test('cotizaciones, préstamos, tarjetas y PDF funcionan sin afectar las cuentas', async ({
  page,
}, testInfo) => {
  const headers = await login(page),
    unique = crypto.randomUUID().slice(0, 8),
    hoy = fechaHoyCostaRica()
  const account = await create(page, 'cuentas', headers, {
    nombreCuenta: `Caja independiente ${unique}`,
    montoInicial: 500,
  })
  const customer = await create(page, 'clientes', headers, {
    nombreCompleto: `Cliente cotización ${unique}`,
    telefono: '88887777',
  })
  await navegar(page, 'Préstamos')
  await abrirNuevo(page)
  await page.getByLabel('Destinatario *', { exact: true }).fill(`Préstamo ${unique}`)
  await page
    .getByLabel('Cuenta que entrega el préstamo *', { exact: true })
    .selectOption(account.id)
  await page.getByLabel('Monto (₡) *', { exact: true }).fill('100')
  const loan = await guardarModal(page, 'Guardar préstamo', 'prestamos')
  await filtrar(page, `Préstamo ${unique}`)
  await page
    .getByRole('button', { name: `Registrar abono al préstamo ${loan.id}`, exact: true })
    .click()
  await expect(page.getByRole('dialog', { name: 'Registrar abono', exact: true })).toContainText(
    `Préstamo ${unique}`,
  )
  await page.getByLabel('Cuenta que recibe el abono *', { exact: true }).selectOption(account.id)
  await page.getByLabel('Monto del abono (₡) *', { exact: true }).fill('50')
  const abono = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/prestamos/${loan.id}/abonos` &&
      r.request().method() === 'POST',
  )
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Registrar abono', exact: true })
    .click()
  expect((await abono).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const pendiente = page
    .locator('.gestion-summary')
    .filter({ hasText: 'Saldo pendiente del filtro' })
  await expect(pendiente).toContainText('₡50,00')
  await page
    .getByRole('button', { name: `Registrar abono al préstamo ${loan.id}`, exact: true })
    .click()
  await page.getByLabel('Cuenta que recibe el abono *', { exact: true }).selectOption(account.id)
  await page.getByLabel('Monto del abono (₡) *', { exact: true }).fill('50')
  const segundoAbono = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/prestamos/${loan.id}/abonos` &&
      r.request().method() === 'POST',
  )
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Registrar abono', exact: true })
    .click()
  expect((await segundoAbono).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(pendiente).toContainText('₡0,00')
  await expect(
    page.getByRole('button', { name: `Registrar abono al préstamo ${loan.id}`, exact: true }),
  ).toBeDisabled()
  await ver(page, loan.id)
  await expect(page.getByRole('button', { name: 'Cambiar estado', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar estado', exact: true }).click()
  await page.getByLabel('Estado del préstamo', { exact: true }).selectOption('Pagado')
  await page.getByRole('button', { name: 'Confirmar estado', exact: true }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Estado del préstamo actualizado.' }),
  ).toBeVisible()
  await navegar(page, 'Tarjetas')
  await abrirNuevo(page)
  await page.getByLabel('Comercio o concepto *', { exact: true }).fill(`Comercio ${unique}`)
  await page.getByLabel('Monto (₡) *', { exact: true }).fill('125')
  const consumo = await guardarModal(page, 'Guardar consumo', 'tarjetas')
  await filtrar(page, `Comercio ${unique}`)
  await ver(page, consumo.id)
  await page.getByRole('button', { name: 'Editar consumo', exact: true }).click()
  await page.getByLabel('Estado *', { exact: true }).selectOption('Pagado')
  const editado = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/tarjetas/${consumo.id}` && r.request().method() === 'PUT',
  )
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Guardar cambios', exact: true })
    .click()
  expect((await editado).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('row').filter({ hasText: `Comercio ${unique}` })).toHaveCount(0)
  await navegar(page, 'Cotizaciones')
  await abrirNuevo(page)
  await page.getByLabel('Buscar cliente', { exact: true }).fill(`Cliente cotización ${unique}`)
  await page.getByLabel('Cliente *', { exact: true }).selectOption(customer.id)
  await page.getByLabel('Horas *', { exact: true }).fill('2')
  await page.getByLabel('Minutos *', { exact: true }).fill('30')
  await page.getByLabel('Tarifa por hora (₡) *', { exact: true }).fill('1000')
  await page.getByRole('button', { name: '+ Agregar servicio', exact: true }).click()
  await page.getByLabel('Equipo *', { exact: true }).nth(1).selectOption('Vagoneta')
  await page.getByLabel('Minutos *', { exact: true }).nth(1).fill('5')
  await page.getByLabel('Tarifa por hora (₡) *', { exact: true }).nth(1).fill('600')
  await page.getByLabel('IVA (%)', { exact: true }).fill('13')
  await page.getByLabel('Notas internas (no salen en el PDF)').fill(`INTERNA-${unique}`)
  const quote = await guardarModal(page, 'Guardar cotización', 'cotizaciones')
  await filtrar(page, `Cliente cotización ${unique}`)
  await ver(page, quote.id)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar cotización PDF', exact: true }).click()
  const file = await download
  await file.saveAs(testInfo.outputPath('cotizacion.pdf'))
  const content = await readFile(testInfo.outputPath('cotizacion.pdf'))
  expect(content.subarray(0, 8).toString()).toBe('%PDF-1.4')
  expect(content.toString()).not.toContain(`INTERNA-${unique}`)
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).click()
  await accesibilidad(page)
  const details = (await (
    await page.request.get(`/api/cotizaciones/${quote.id}`, { headers })
  ).json()) as { montoTotal: number }
  expect(details.montoTotal).toBe(3559.5)
  await create(page, 'trabajos', headers, {
    codigoTrabajo: `TRB-PDF-${unique}`,
    clienteId: customer.id,
    tipoServicio: 'BackHoe',
    fechaTrabajo: hoy,
    cantidadHoras: 1,
    tarifaPorHora: 1000,
    porcentajeIva: 0,
  })
  await navegar(page, 'Reportes')
  await page.getByLabel('Buscar cliente', { exact: true }).fill(`Cliente cotización ${unique}`)
  await page.getByLabel('Cliente', { exact: true }).selectOption(customer.id)
  const report = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar reporte PDF', exact: true }).click()
  await (await report).saveAs(testInfo.outputPath('estado-de-cuenta.pdf'))
  await page.goto('/historial')
  await expect(page).toHaveURL(/\/reportes$/)
  await expect(page.getByRole('heading', { name: 'Reportes', level: 1, exact: true })).toBeVisible()
  await expect(page.locator('a[href="/historial"]')).toHaveCount(0)
  await navegar(page, 'Actividad económica')
  await expect(page.getByRole('heading', { name: 'Flujo neto', exact: true })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Movimientos diarios', exact: true }),
  ).toBeVisible()
  await accesibilidad(page)
  const accounts = (await (await page.request.get('/api/cuentas', { headers })).json()) as {
    id: string
    saldoActual: number
  }[]
  expect(accounts.find((x) => x.id === account.id)?.saldoActual).toBe(500)
})

test('administración permite crear usuarios, cambiar acceso y restablecer contraseñas', async ({
  page,
}) => {
  await login(page)
  const unique = crypto.randomUUID().slice(0, 8),
    email = `operador-${unique}@example.test`
  await navegar(page, 'Usuarios y roles')
  await abrirNuevo(page)
  await page.getByLabel('Nombre completo *', { exact: true }).fill(`Operador ${unique}`)
  await page.getByLabel('Correo electrónico *', { exact: true }).fill(email)
  await page.getByLabel('Rol *', { exact: true }).selectOption({ label: 'User' })
  await page.getByLabel('Contraseña inicial *', { exact: true }).fill('ContraseñaInicial123!')
  const user = await guardarModal(page, 'Crear usuario', 'usuarios')
  await filtrar(page, `Operador ${unique}`)
  await ver(page, user.id)
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).click()
  await accesibilidad(page)
  await ver(page, user.id)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Editar usuario', exact: true })
    .click()
  await page.getByRole('checkbox', { name: 'Usuario activo', exact: true }).uncheck()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Guardar cambios de usuario', exact: true })
    .click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('cell', { name: 'Inactivo', exact: true })).toBeVisible()
  await ver(page, user.id)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Restablecer contraseña', exact: true })
    .click()
  await page.getByLabel('Nueva contraseña *', { exact: true }).fill('ContraseñaNuevaSegura123!')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirmar nueva contraseña', exact: true })
    .click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Contraseña actualizada y sesiones revocadas.' }),
  ).toBeVisible()
  const rejected = await page.request.post('/api/auth/login', {
    headers: { 'X-EasyFinanzas-Client': 'web' },
    data: { email, password: 'ContraseñaNuevaSegura123!' },
  })
  expect(rejected.status()).toBe(401)
})
