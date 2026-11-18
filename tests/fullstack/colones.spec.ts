import { expect, test } from '@playwright/test'

test('los montos se muestran en colones y llegan como números exactos a la API', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = (await (await login).json()) as { accessToken: string }
  await expect(page).toHaveURL(/\/dashboard$/)
  const unique = crypto.randomUUID().slice(0, 8)
  await page.goto('/cuentas')
  await page.locator('#nuevo-registro').click()
  await page.getByLabel('Nombre de la cuenta *', { exact: true }).fill(`Caja colones ${unique}`)
  const opening = page.getByLabel(/Saldo inicial/)
  await opening.pressSequentially('2000,50')
  await expect(opening).toHaveValue('2.000,50')
  const created = page.waitForResponse(
    (r) => r.url().endsWith('/api/cuentas') && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Guardar cuenta', exact: true }).click()
  const response = await created
  expect(response.status()).toBe(201)
  expect(response.request().postDataJSON().montoInicial).toBe(2000.5)
  const account = (await response.json()) as { id: string; saldoActual: number }
  expect(account.saldoActual).toBe(2000.5)
  await page.goto('/gastos')
  await page.locator('#nuevo-registro').click()
  const gastoDialog = page.getByRole('dialog')
  await expect(gastoDialog).toBeVisible()
  await gastoDialog.getByLabel('Concepto *', { exact: true }).fill(`Combustible colones ${unique}`)
  await gastoDialog.getByLabel('Cuenta de pago *', { exact: true }).selectOption(account.id)
  const amount = gastoDialog.getByLabel('Monto (₡) *', { exact: true })
  await amount.pressSequentially('1000,25')
  await expect(amount).toHaveValue('1.000,25')
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/api/gastos') && r.request().method() === 'POST',
  )
  await gastoDialog.getByRole('button', { name: 'Guardar gasto', exact: true }).click()
  const expense = await saved
  expect(expense.status()).toBe(201)
  expect(expense.request().postDataJSON().montoGasto).toBe(1000.25)
  const headers = { Authorization: `Bearer ${accessToken}` }
  const cuentas = (await (await page.request.get('/api/cuentas', { headers })).json()) as {
    id: string
    saldoActual: number
  }[]
  expect(cuentas.find((c) => c.id === account.id)?.saldoActual).toBe(1000.25)
  const loanAccountResponse = await page.request.post('/api/cuentas', {
    headers: { Authorization: `Bearer ${accessToken}` },
    data: { nombreCuenta: `Caja préstamo colones ${unique}`, montoInicial: 2000000 },
  })
  expect(loanAccountResponse.status()).toBe(201)
  const loanAccount = (await loanAccountResponse.json()) as { id: string }
  await page.goto('/prestamos')
  await page.locator('#nuevo-registro').click()
  const prestamoDialog = page.getByRole('dialog')
  await expect(prestamoDialog).toBeVisible()
  await prestamoDialog
    .getByLabel('Destinatario *', { exact: true })
    .fill(`Préstamo colones ${unique}`)
  await prestamoDialog
    .getByLabel('Cuenta que entrega el préstamo *', { exact: true })
    .selectOption(loanAccount.id)
  await prestamoDialog.getByLabel('Monto (₡) *', { exact: true }).fill('1.234.567,89')
  const loan = page.waitForResponse(
    (r) => r.url().endsWith('/api/prestamos') && r.request().method() === 'POST',
  )
  await prestamoDialog.getByRole('button', { name: 'Guardar préstamo', exact: true }).click()
  const loanResponse = await loan
  expect(loanResponse.status()).toBe(201)
  expect(loanResponse.request().postDataJSON().monto).toBe(1234567.89)
  await page.goto('/cuentas')
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(`Caja colones ${unique}`)
  await page
    .getByRole('button', { name: `Ver detalle del registro ${account.id}`, exact: true })
    .click()
  await expect(page.getByText('₡1.000,25', { exact: true }).first()).toBeVisible()
})
