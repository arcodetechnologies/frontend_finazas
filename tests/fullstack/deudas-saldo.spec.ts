import { expect, test } from '@playwright/test'
import { fechaHoyCostaRica } from '../../src/features/trabajos/types'

test('el pago de deuda explica fondos insuficientes, conserva el borrador y permite corregir la cuenta', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = (await (await login).json()) as { accessToken: string }
  const headers = { Authorization: `Bearer ${accessToken}` }
  const unique = crypto.randomUUID().slice(0, 8)
  const today = fechaHoyCostaRica()
  async function create(path: string, data: unknown) {
    const response = await page.request.post(`/api/${path}`, { headers, data })
    expect(response.status()).toBe(201)
    return (await response.json()) as { id: string }
  }
  const poor = await create('cuentas', {
    nombreCuenta: `Caja limitada ${unique}`,
    montoInicial: 400,
  })
  const stale = await create('cuentas', {
    nombreCuenta: `Caja concurrente ${unique}`,
    montoInicial: 150000,
  })
  const funded = await create('cuentas', {
    nombreCuenta: `Banco suficiente ${unique}`,
    montoInicial: 120000,
  })
  const creditor = `Proveedor saldo ${unique}`
  const debt = await create('deudas', {
    operacionId: crypto.randomUUID(),
    fechaDeuda: today,
    acreedor: creditor,
    montoTotal: 100000,
  })
  let paymentPosts = 0
  const paymentPath = `/api/deudas/${debt.id}/abonos`
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === paymentPath && r.method() === 'POST') paymentPosts++
  })
  await expect(page).toHaveURL(/\/dashboard$/)
  const more = page.locator('.mobile-more')
  if (await more.isVisible()) await more.locator('summary').click()
  await page.getByRole('link', { name: 'Deudas por pagar', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Deudas por pagar', exact: true, level: 1 }),
  ).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(creditor)
  await page
    .getByRole('button', { name: `Registrar pago de deuda ${debt.id}`, exact: true })
    .click()
  const modal = page.getByRole('dialog', { name: 'Registrar pago de deuda', exact: true })
  const amount = modal.getByRole('textbox', { name: 'Monto (₡) *', exact: true })
  const account = modal.getByRole('combobox', { name: 'Cuenta de pago *', exact: true })
  await account.selectOption(poor.id)
  await amount.fill('100.000')
  await modal.getByLabel('Comprobante o nota (opcional)').fill('SINPE de prueba')
  const submit = modal.getByRole('button', { name: 'Registrar pago de deuda', exact: true })
  await submit.click()
  const alert = modal.getByRole('alert')
  await expect(alert).toContainText('solo tiene ₡400,00 disponibles')
  await expect(alert).toBeFocused()
  await expect(amount).toHaveValue('100.000')
  expect(paymentPosts).toBe(0)

  // El saldo cambia después de abrir el modal: la validación definitiva sigue en el backend.
  await account.selectOption(stale.id)
  await create('gastos', {
    operacionId: crypto.randomUUID(),
    cuentaId: stale.id,
    fechaGasto: today,
    montoGasto: 149800,
    descripcion: 'Salida concurrente',
    tipoGasto: 'Personal',
  })
  const rejection = page.waitForResponse(
    (r) => new URL(r.url()).pathname === paymentPath && r.request().method() === 'POST',
  )
  await submit.click()
  expect((await rejection).status()).toBe(409)
  await expect(alert).toHaveText('La cuenta no tiene saldo suficiente. Actualiza sus movimientos.')
  await expect(alert).toBeFocused()
  await expect(amount).toHaveValue('100.000')
  await expect(modal.getByLabel('Comprobante o nota (opcional)')).toHaveValue('SINPE de prueba')
  await expect(
    account.getByRole('option', { name: `Caja concurrente ${unique} · ₡200,00`, exact: true }),
  ).toHaveCount(1)
  const errorBounds = await alert.boundingBox()
  const footerBounds = await modal.locator('.form-actions').boundingBox()
  expect(errorBounds!.y + errorBounds!.height).toBeLessThanOrEqual(footerBounds!.y)
  expect(paymentPosts).toBe(1)
  const accountsAfterRejection = (await (
    await page.request.get('/api/cuentas', { headers })
  ).json()) as { id: string; saldoActual: number }[]
  expect(accountsAfterRejection.find((a) => a.id === poor.id)?.saldoActual).toBe(400)
  expect(accountsAfterRejection.find((a) => a.id === stale.id)?.saldoActual).toBe(200)
  const unpaid = await (
    await page.request.get(`/api/deudas?search=${encodeURIComponent(creditor)}`, { headers })
  ).json()
  expect(unpaid.items[0].saldoPendiente).toBe(100000)

  await account.selectOption(funded.id)
  const success = page.waitForResponse(
    (r) => new URL(r.url()).pathname === paymentPath && r.request().method() === 'POST',
  )
  await submit.click()
  expect((await success).status()).toBe(201)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: `Registrar pago de deuda ${debt.id}`, exact: true }),
  ).toBeDisabled()
  const payments = await (await page.request.get(`${paymentPath}`, { headers })).json()
  expect(payments.totalCount).toBe(1)
  const accounts = (await (await page.request.get('/api/cuentas', { headers })).json()) as {
    id: string
    saldoActual: number
  }[]
  expect(accounts.find((a) => a.id === funded.id)?.saldoActual).toBe(20000)
})
