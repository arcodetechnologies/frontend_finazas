import { expect, test, type Page } from '@playwright/test'

async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const response = page.waitForResponse((item) => item.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const result = await response
  expect(result.status()).toBe(200)
  const { accessToken } = (await result.json()) as { accessToken: string }
  await expect(page).toHaveURL(/\/dashboard$/)
  return { Authorization: `Bearer ${accessToken}` }
}

test('Sobres crea, agrega, retira, conserva historial y devuelve el saldo a la cuenta', async ({
  page,
}) => {
  const headers = await login(page)
  const unique = crypto.randomUUID().slice(0, 8)
  const accountResponse = await page.request.post('/api/cuentas', {
    headers,
    data: { nombreCuenta: `Cuenta sobre ${unique}`, montoInicial: 1000 },
  })
  expect(accountResponse.status()).toBe(201)
  const account = (await accountResponse.json()) as { id: string }

  await page.goto('/sobres')
  await page.getByRole('button', { name: '+ Nuevo sobre', exact: true }).click()
  await page.getByLabel('Nombre del sobre *', { exact: true }).fill(`Reserva ${unique}`)
  await page.getByLabel('Cuenta vinculada *', { exact: true }).selectOption(account.id)
  await page.getByLabel('Monto inicial *', { exact: true }).fill('300')
  const create = page.waitForResponse(
    (item) => item.url().endsWith('/api/sobres') && item.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Crear sobre', exact: true }).click()
  const createResponse = await create
  expect(createResponse.status()).toBe(201)
  const sobre = (await createResponse.json()) as { id: string }
  const row = page.getByRole('row').filter({ hasText: `Reserva ${unique}` })
  await expect(row).toContainText('₡300,00')

  await row.getByRole('button', { name: 'Agregar', exact: true }).click()
  await page.getByLabel('Monto *', { exact: true }).fill('50')
  const deposit = page.waitForResponse(
    (item) => item.url().endsWith('/depositos') && item.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Agregar dinero', exact: true }).click()
  expect((await deposit).status()).toBe(200)
  await expect(row).toContainText('₡350,00')

  await row.getByRole('button', { name: 'Retirar', exact: true }).click()
  await page.getByLabel('Monto *', { exact: true }).fill('100')
  const withdrawal = page.waitForResponse(
    (item) => item.url().endsWith('/retiros') && item.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Retirar dinero', exact: true }).click()
  expect((await withdrawal).status()).toBe(200)
  await expect(row).toContainText('₡250,00')

  await row.getByRole('button', { name: 'Retirar', exact: true }).click()
  await page.getByLabel('Monto *', { exact: true }).fill('250')
  const finalWithdrawal = page.waitForResponse(
    (item) => item.url().endsWith('/retiros') && item.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Retirar dinero', exact: true }).click()
  expect((await finalWithdrawal).status()).toBe(200)
  await expect(row).toContainText('₡0,00')

  await row.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await page.getByRole('button', { name: 'Sí, eliminar sobre', exact: true }).click()
  await expect(page.getByRole('row').filter({ hasText: `Reserva ${unique}` })).toHaveCount(0)

  const history = await page.request.get(`/api/sobres/${sobre.id}/movimientos`, { headers })
  expect(history.status()).toBe(200)
  expect((await history.json()).totalCount).toBe(4)
  const accounts = (await (await page.request.get('/api/cuentas', { headers })).json()) as {
    id: string
    saldoActual: number
  }[]
  expect(accounts).toContainEqual(expect.objectContaining({ id: account.id, saldoActual: 1000 }))
})
