import { expect, test } from '@playwright/test'
import { formatearColones } from '../../src/shared/format/colones'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'
import type { ClientesConSaldoPage } from '../../src/features/estadisticas/api/clientesConSaldoApi'
import AxeBuilder from '@axe-core/playwright'

test('Inicio muestra doce indicadores reales y permite asignar el grupo de una cuenta', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = (await (await login).json()) as { accessToken: string }
  await expect(page).toHaveURL(/\/dashboard$/)
  const headers = { Authorization: `Bearer ${accessToken}` }
  const unique = crypto.randomUUID().slice(0, 8)
  await page.goto('/cuentas')
  await page.locator('#nuevo-registro').click()
  const dialog = page.getByRole('dialog', { name: 'Nueva cuenta', exact: true })
  await dialog.getByLabel('Nombre de la cuenta *', { exact: true }).fill(`Reserva ${unique}`)
  await dialog.getByLabel('Grupo de la cuenta', { exact: true }).selectOption('Efectivo')
  await dialog.getByLabel(/Saldo inicial/).pressSequentially('2000,50')
  const saving = page.waitForResponse(
    (r) => r.url().endsWith('/api/cuentas') && r.request().method() === 'POST',
  )
  await dialog.getByRole('button', { name: 'Guardar cuenta' }).click()
  const saved = await saving
  expect(saved.status()).toBe(201)
  const account = (await saved.json()) as { id: string; tipoCuenta: string }
  expect(account.tipoCuenta).toBe('Efectivo')
  await expect(dialog).not.toBeVisible()
  const before = (await (
    await page.request.get('/api/estadisticas/resumen', { headers })
  ).json()) as Record<string, number>
  expect(before.saldoEfectivo).toBeGreaterThanOrEqual(2000.5)
  expect(before.totalCuentas).toBe(
    before.saldoEfectivo + before.saldoBcr + before.saldoBac + before.saldoMutual,
  )
  // Por cobrar ya excluye el IVA; el facturado sin IVA es cuentas - fondo + pendiente.
  expect(before.totalFacturadoSinIva).toBeCloseTo(
    before.totalCuentas - before.ivaPorPagar + before.porCobrar,
    2,
  )
  const changed = await page.request.put(`/api/cuentas/${account.id}`, {
    headers,
    data: { nombreCuenta: `Reserva ${unique}`, tipoCuenta: 'Mutual' },
  })
  expect(changed.ok(), await changed.text()).toBeTruthy()
  const data = (await (
    await page.request.get('/api/estadisticas/resumen', { headers })
  ).json()) as Record<string, number>
  expect(data.saldoEfectivo).toBeCloseTo(before.saldoEfectivo - 2000.5, 2)
  expect(data.saldoMutual).toBeCloseTo(before.saldoMutual + 2000.5, 2)
  expect(data.totalCuentas).toBe(before.totalCuentas)
  expect(data.totalFacturadoSinIva).toBeCloseTo(
    data.totalCuentas - data.ivaPorPagar + data.porCobrar,
    2,
  )
  await page.goto('/dashboard')
  for (const [label, key] of Object.entries({
    Efectivo: 'saldoEfectivo',
    BCR: 'saldoBcr',
    BAC: 'saldoBac',
    Mutual: 'saldoMutual',
    'Total facturado': 'totalFacturado',
    'Total facturado sin IVA': 'totalFacturadoSinIva',
    'Crédito Mutual': 'saldoPendienteTarjetaMutual',
    'Total de cuentas': 'totalCuentas',
    'Por cobrar de trabajos': 'porCobrar',
    'Por cobrar de préstamos': 'prestamosPorCobrar',
    'IVA por pagar': 'ivaPorPagar',
    'Lo que tengo (sin IVA)': 'loQueTengoSinIva',
  })) {
    const card = page
      .locator('.stat-card')
      .filter({ has: page.getByRole('heading', { name: label, exact: true }) })
    await expect(card.locator('.stat-value')).toHaveText(formatearColones(data[key]))
  }
  await expect(page.locator('.dashboard-main .stat-card')).toHaveCount(12)
  await expect(
    page.getByText('Total de cuentas + por cobrar de trabajos', { exact: true }),
  ).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy()
  await page.reload()
  await expect(
    page.getByRole('region', { name: 'Resumen financiero', exact: true }),
  ).toHaveAttribute('aria-busy', 'false')
  await expect(page.locator('.dashboard-main .stat-card')).toHaveCount(12)
})

test('Inicio reemplaza módulos y cuenta por saldos de clientes y solicita solo la página visible', async ({
  page,
}, testInfo) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = (await (await login).json()) as { accessToken: string }
  const headers = { Authorization: `Bearer ${accessToken}` }
  const unique = crypto.randomUUID().slice(0, 8)
  for (let i = 1; i <= 12; i++) {
    const customer = await page.request.post('/api/clientes', {
      headers,
      data: {
        nombreCompleto: `Inicio pendiente ${unique} ${String(i).padStart(2, '0')}`,
        telefono: '88887777',
      },
    })
    expect(customer.status()).toBe(201)
    const { id: clienteId } = (await customer.json()) as { id: string }
    const work = await page.request.post('/api/trabajos', {
      headers,
      data: {
        codigoTrabajo: `INI-${unique}-${i}`,
        clienteId,
        tipoServicio: 'BackHoe',
        fechaTrabajo: fechaHoyCostaRica(),
        cantidadHoras: 1,
        tarifaPorHora: 1000 + i,
        porcentajeIva: 13,
      },
    })
    expect(work.status(), await work.text()).toBe(201)
  }
  const endpoint = '/api/estadisticas/clientes-con-saldo'
  const first = (await (
    await page.request.get(`${endpoint}?page=1`, { headers })
  ).json()) as ClientesConSaldoPage
  const second = (await (
    await page.request.get(`${endpoint}?page=2`, { headers })
  ).json()) as ClientesConSaldoPage
  expect(first.items).toHaveLength(10)
  expect(first.totalCount).toBeGreaterThanOrEqual(12)
  const requests: URL[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname.startsWith('/api/')) requests.push(url)
  })
  await page.goto('/dashboard')
  const panel = page.getByRole('region', { name: 'Clientes con saldo pendiente', exact: true })
  const table = panel.getByRole('table')
  await expect(panel).toHaveAttribute('aria-busy', 'false')
  await expect(table.getByRole('columnheader')).toHaveText(['Cliente', 'Total por pagar'])
  const rows = table.locator('tbody tr')
  await expect(rows).toHaveCount(10)
  for (const [i, item] of first.items.entries())
    await expect(rows.nth(i).getByRole('cell')).toHaveText([
      item.nombreCliente,
      formatearColones(item.totalPendiente),
    ])
  await expect(
    page.getByRole('heading', { name: 'Tu negocio, paso a paso', exact: true }),
  ).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Mi cuenta', exact: true })).toHaveCount(0)
  await expect(page.locator('.dashboard-main .stat-card')).toHaveCount(12)
  expect(
    requests.filter((url) => url.pathname === endpoint).map((url) => url.searchParams.get('page')),
  ).toEqual(['1'])
  const next = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === endpoint && new URL(r.url()).searchParams.get('page') === '2',
  )
  await panel.getByRole('button', { name: 'Página siguiente' }).click()
  expect((await next).status()).toBe(200)
  await expect(panel).toHaveAttribute('aria-busy', 'false')
  await expect(rows).toHaveCount(second.items.length)
  for (const [i, item] of second.items.entries())
    await expect(rows.nth(i).getByRole('cell')).toHaveText([
      item.nombreCliente,
      formatearColones(item.totalPendiente),
    ])
  expect(
    requests.filter((url) => url.pathname === endpoint).map((url) => url.searchParams.get('page')),
  ).toEqual(['1', '2'])
  expect(requests.filter((url) => url.pathname === '/api/estadisticas/resumen')).toHaveLength(1)
  expect(requests.some((url) => ['/api/clientes', '/api/trabajos'].includes(url.pathname))).toBe(
    false,
  )
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await panel.screenshot({ path: testInfo.outputPath('inicio-saldos.png') })
})
