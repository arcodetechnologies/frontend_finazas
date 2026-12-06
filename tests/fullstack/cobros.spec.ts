import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'

test('cuentas y abonos registran pagos, conservan movimientos y revierten el saldo al anular', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const authenticated = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = (await (await authenticated).json()) as { accessToken: string }
  await expect(page).toHaveURL(/\/dashboard$/)
  const unique = crypto.randomUUID().slice(0, 8)
  const headers = { Authorization: `Bearer ${accessToken}` }
  const accountName = `Caja cobros ${unique}`

  await page.getByRole('link', { name: 'Cuentas y cajas', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Cuentas y cajas', exact: true })).toBeVisible()
  const creada = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/cuentas' && r.request().method() === 'POST',
  )
  await page.locator('#nuevo-registro').click()
  await page.getByLabel('Nombre de la cuenta *', { exact: true }).fill(accountName)
  await page.getByLabel(/Saldo inicial/).fill('250')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Guardar cuenta', exact: true })
    .click()
  const creadaResponse = await creada
  expect(creadaResponse.status(), await creadaResponse.text()).toBe(201)
  const account = (await creadaResponse.json()) as { id: string }
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(accountName)
  await page.getByRole('button', { name: `Editar registro ${account.id}`, exact: true }).click()
  const renamed = `${accountName} actualizada`
  await page.getByLabel('Nombre de la cuenta *', { exact: true }).fill(renamed)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Guardar cuenta', exact: true })
    .click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(renamed)
  await expect(page.getByRole('cell', { name: renamed, exact: true })).toBeVisible()

  const customerResponse = await page.request.post('/api/clientes', {
    headers,
    data: { nombreCompleto: `Cliente cobros ${unique}`, telefono: '88887777' },
  })
  expect(customerResponse.status()).toBe(201)
  const customer = (await customerResponse.json()) as { id: string }
  const workResponse = await page.request.post('/api/trabajos', {
    headers,
    data: {
      codigoTrabajo: `TRB-COB-${unique}`,
      clienteId: customer.id,
      tipoServicio: 'BackHoe',
      fechaTrabajo: fechaHoyCostaRica(),
      cantidadHoras: 1,
      tarifaPorHora: 1000,
      porcentajeIva: 0,
    },
  })
  expect(workResponse.status()).toBe(201)
  const work = (await workResponse.json()) as { id: string; codigoTrabajo: string }

  await page.getByRole('link', { name: 'Abonos', exact: true }).click()
  await page.locator('#nuevo-registro').click()
  const abonoDialog = page.getByRole('dialog')
  await abonoDialog.getByLabel('Buscar trabajo por código o cliente').fill(work.codigoTrabajo)
  await expect(abonoDialog.getByLabel(/Trabajo pendiente/)).toBeEnabled()
  await abonoDialog.getByLabel(/Trabajo pendiente/).selectOption(work.id)
  await abonoDialog.getByLabel(/Cuenta que recibe el abono/).selectOption({ label: renamed })
  await abonoDialog.getByLabel(/Monto del abono/).fill('400')
  await abonoDialog.getByLabel(/Nota o comprobante/).fill('Primer pago')
  await abonoDialog
    .getByRole('button', { name: '+ Crear cuenta desde este abono', exact: true })
    .click()
  const cuentaModal = page.getByRole('dialog', { name: 'Crear cuenta sin salir del abono' })
  await expect(cuentaModal).toBeVisible()
  await cuentaModal.getByLabel('Nombre de la cuenta *', { exact: true }).fill(`Auxiliar ${unique}`)
  await cuentaModal.getByLabel(/Saldo inicial/).fill('50')
  await cuentaModal.getByRole('button', { name: 'Guardar cuenta', exact: true }).click()
  await expect(cuentaModal).toHaveCount(0)
  await expect(abonoDialog.getByLabel(/Monto del abono/)).toHaveValue('400')
  await expect(abonoDialog.getByLabel(/Nota o comprobante/)).toHaveValue('Primer pago')
  await abonoDialog.getByLabel(/Cuenta que recibe el abono/).selectOption({ label: renamed })
  const primerPago = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/abonos' && r.request().method() === 'POST',
  )
  await abonoDialog.getByRole('button', { name: 'Registrar abono', exact: true }).click()
  expect((await primerPago).status()).toBe(201)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Abono registrado.' })).toBeVisible()
  const partial = await (await page.request.get(`/api/trabajos/${work.id}`, { headers })).json()
  expect(partial).toMatchObject({ estado: 'Parcial', montoAbonado: 400, saldoPendiente: 600 })

  await page.locator('#nuevo-registro').click()
  const segundoDialog = page.getByRole('dialog')
  await segundoDialog.getByLabel('Buscar trabajo por código o cliente').fill(work.codigoTrabajo)
  await expect(segundoDialog.getByLabel(/Trabajo pendiente/)).toBeEnabled()
  await segundoDialog.getByLabel(/Trabajo pendiente/).selectOption(work.id)
  await segundoDialog.getByLabel(/Cuenta que recibe el abono/).selectOption({ label: renamed })
  await segundoDialog.getByLabel(/Monto del abono/).fill('600')
  const segundoPago = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/abonos' && r.request().method() === 'POST',
  )
  await segundoDialog.getByRole('button', { name: 'Registrar abono', exact: true }).click()
  expect((await segundoPago).status()).toBe(201)
  const abono = (await (await segundoPago).json()) as { id: string }
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Abono registrado.' })).toBeVisible()
  expect(
    await (await page.request.get(`/api/trabajos/${work.id}`, { headers })).json(),
  ).toMatchObject({ estado: 'Pagado', montoAbonado: 1000, saldoPendiente: 0 })

  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(work.codigoTrabajo)
  await page
    .getByRole('button', { name: `Ver detalle del registro ${abono.id}`, exact: true })
    .click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Eliminar abono', exact: true })
    .click()
  await page
    .getByLabel('Motivo de anulación *', { exact: true })
    .fill('Comprobante duplicado de prueba')
  await page.getByRole('button', { name: 'Sí, eliminar abono', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('cell', { name: 'Anulado', exact: true })).toHaveCount(0)
  expect((await page.request.get(`/api/abonos/${abono.id}`, { headers })).status()).toBe(404)
  expect(
    await (await page.request.get(`/api/trabajos/${work.id}`, { headers })).json(),
  ).toMatchObject({ estado: 'Parcial', montoAbonado: 400, saldoPendiente: 600 })

  await page.getByRole('link', { name: 'Trabajos', exact: true }).click()
  await page
    .getByRole('searchbox', { name: 'Buscar trabajos', exact: true })
    .fill(work.codigoTrabajo)
  const stats = page.getByRole('region', { name: 'Estadísticas de trabajos' })
  await expect(
    stats
      .getByRole('article')
      .filter({ hasText: 'Trabajos totales' })
      .getByText('1', { exact: true }),
  ).toBeVisible()
  await expect(stats.getByRole('article').filter({ hasText: 'Facturado' })).toContainText('1')
  await page.getByRole('link', { name: 'Abonos', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Abonos', exact: true })).toBeVisible()
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])

  await page.getByRole('link', { name: 'Cuentas y cajas', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Cuentas y cajas', exact: true })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(renamed)
  await page
    .getByRole('button', { name: `Ver detalle del registro ${account.id}`, exact: true })
    .click()
  const detalle = page.getByRole('dialog')
  await expect(
    detalle.getByRole('table', { name: 'Historial de movimientos de la cuenta' }),
  ).toBeVisible()
  const cuentas = (await (await page.request.get('/api/cuentas', { headers })).json()) as {
    id: string
    nombreCuenta: string
    saldoActual: number
  }[]
  const current = cuentas.find((c) => c.id === account.id)!
  expect(current.nombreCuenta).toBe(renamed)
  expect(current.saldoActual).toBe(650)
  const movements = await (
    await page.request.get(`/api/cuentas/${current.id}/movimientos`, { headers })
  ).json()
  expect(movements).toMatchObject({ totalCount: 4, totalEntradas: 1250, totalSalidas: 600 })

  await detalle.getByRole('button', { name: 'Desactivar cuenta', exact: true }).click()
  const desactivada = page.waitForResponse(
    (r) => new URL(r.url()).pathname === `/api/cuentas/${account.id}/estado`,
  )
  await page.getByRole('button', { name: 'Sí, desactivar cuenta', exact: true }).click()
  expect((await desactivada).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Cuenta desactivada.' })).toBeVisible()
  await page
    .getByRole('button', { name: `Ver detalle del registro ${account.id}`, exact: true })
    .click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Activar cuenta', exact: true })
    .click()
  const activada = page.waitForResponse(
    (r) => new URL(r.url()).pathname === `/api/cuentas/${account.id}/estado`,
  )
  await page.getByRole('button', { name: 'Sí, activar cuenta', exact: true }).click()
  expect((await activada).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Cuenta activada.' })).toBeVisible()
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
