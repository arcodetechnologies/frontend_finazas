import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/features/trabajos/types'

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
  const accountName = `Caja cobros ${unique}`
  await page.getByRole('link', { name: 'Cuentas y cajas', exact: true }).click()
  await page.getByRole('button', { name: '+ Nueva cuenta', exact: true }).click()
  await page.getByLabel('Nombre de la cuenta *', { exact: true }).fill(accountName)
  await page.getByLabel(/Saldo inicial/).fill('250')
  await page.getByRole('button', { name: 'Guardar cuenta', exact: true }).click()
  await expect(page.getByRole('heading', { name: accountName, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Renombrar cuenta', exact: true }).click()
  const renamed = `${accountName} actualizada`
  await page.getByLabel('Nombre de la cuenta *', { exact: true }).fill(renamed)
  await page.getByRole('button', { name: 'Guardar cuenta', exact: true }).click()
  await expect(page.getByRole('heading', { name: renamed, exact: true })).toBeVisible()
  const headers = { Authorization: `Bearer ${accessToken}` }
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
  await page.getByLabel('Buscar trabajo por código o cliente').fill(work.codigoTrabajo)
  await expect(page.getByLabel(/Trabajo pendiente/)).toBeEnabled()
  await page.getByLabel(/Trabajo pendiente/).selectOption(work.id)
  await page.getByLabel(/Cuenta que recibe el abono/).selectOption({ label: renamed })
  await page.getByLabel(/Monto del abono/).fill('400')
  await page.getByLabel(/Nota o comprobante/).fill('Primer pago')
  await page.getByRole('button', { name: '+ Crear cuenta desde este abono', exact: true }).click()
  const modal = page.getByRole('dialog', { name: 'Crear cuenta sin salir del abono' })
  await expect(modal).toBeVisible()
  await modal.getByLabel('Nombre de la cuenta *', { exact: true }).fill(`Auxiliar ${unique}`)
  await modal.getByLabel(/Saldo inicial/).fill('50')
  await modal.getByRole('button', { name: 'Guardar cuenta', exact: true }).click()
  await expect(modal).not.toBeVisible()
  await expect(page.getByLabel(/Monto del abono/)).toHaveValue('400')
  await expect(page.getByLabel(/Nota o comprobante/)).toHaveValue('Primer pago')
  await page.getByLabel(/Cuenta que recibe el abono/).selectOption({ label: renamed })
  await page.getByRole('button', { name: 'Registrar abono', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Abono registrado.' })).toBeVisible()
  const partial = await (await page.request.get(`/api/trabajos/${work.id}`, { headers })).json()
  expect(partial).toMatchObject({ estado: 'Parcial', montoAbonado: 400, saldoPendiente: 600 })
  await page.getByRole('button', { name: '+ Nuevo abono', exact: true }).click()
  await page.getByLabel('Buscar trabajo por código o cliente').fill(work.codigoTrabajo)
  await expect(page.getByLabel(/Trabajo pendiente/)).toBeEnabled()
  await page.getByLabel(/Trabajo pendiente/).selectOption(work.id)
  await page.getByLabel(/Cuenta que recibe el abono/).selectOption({ label: renamed })
  await page.getByLabel(/Monto del abono/).fill('600')
  await page.getByRole('button', { name: 'Registrar abono', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Abono registrado.' })).toBeVisible()
  expect(
    await (await page.request.get(`/api/trabajos/${work.id}`, { headers })).json(),
  ).toMatchObject({ estado: 'Pagado', montoAbonado: 1000, saldoPendiente: 0 })
  await page.getByRole('button', { name: 'Anular abono', exact: true }).click()
  await page
    .getByLabel('Motivo de anulación *', { exact: true })
    .fill('Comprobante duplicado de prueba')
  await page.getByRole('button', { name: 'Confirmar anulación', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Abono anulado', exact: true })).toBeVisible()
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
  await page.getByRole('button', { name: `Ver cuenta ${renamed}`, exact: true }).click()
  await expect(
    page.getByRole('table', { name: 'Historial de movimientos de la cuenta' }),
  ).toBeVisible()
  const account = (await (await page.request.get('/api/cuentas', { headers })).json()) as {
    id: string
    nombreCuenta: string
    saldoActual: number
  }[]
  const current = account.find((c) => c.nombreCuenta === renamed)!
  expect(current.saldoActual).toBe(650)
  const movements = await (
    await page.request.get(`/api/cuentas/${current.id}/movimientos`, { headers })
  ).json()
  expect(movements).toMatchObject({ totalCount: 4, totalEntradas: 1250, totalSalidas: 600 })
  await page.getByRole('button', { name: 'Desactivar cuenta', exact: true }).click()
  await page.getByRole('button', { name: 'Confirmar estado', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Cuenta desactivada.' })).toBeVisible()
  await page.getByRole('button', { name: 'Activar cuenta', exact: true }).click()
  await page.getByRole('button', { name: 'Confirmar estado', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Cuenta activada.' })).toBeVisible()
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
