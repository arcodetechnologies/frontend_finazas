import { expect, test } from '@playwright/test'
import { formatearColones } from '../../src/shared/format/colones'

test('Inicio muestra ocho indicadores reales y permite asignar el grupo de una cuenta', async ({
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
  await page.goto('/dashboard')
  for (const [label, key] of Object.entries({
    Efectivo: 'saldoEfectivo',
    BCR: 'saldoBcr',
    BAC: 'saldoBac',
    Mutual: 'saldoMutual',
    'Total facturado': 'totalFacturado',
    'Total de cuentas': 'totalCuentas',
    'Por cobrar de trabajos': 'porCobrar',
    'Por cobrar de préstamos': 'prestamosPorCobrar',
  })) {
    const card = page
      .locator('.stat-card')
      .filter({ has: page.getByRole('heading', { name: label, exact: true }) })
    await expect(card.locator('.stat-value')).toHaveText(formatearColones(data[key]))
  }
  await expect(page.locator('.dashboard-main .stat-card')).toHaveCount(8)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy()
  await page.reload()
  await expect(
    page.getByRole('region', { name: 'Resumen financiero', exact: true }),
  ).toHaveAttribute('aria-busy', 'false')
  await expect(page.locator('.dashboard-main .stat-card')).toHaveCount(8)
})
