import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Mutations run only against the disposable database created by test-fullstack.sh.
test('Vagoneta calcula por viaje con IVA, persiste y permite volver al cobro por hora', async ({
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
  const name = `Cliente viajes ${unique}`
  const customerResponse = await page.request.post('/api/clientes', {
    headers,
    data: { nombreCompleto: name, telefono: '88887777' },
  })
  expect(customerResponse.status()).toBe(201)
  const customer = (await customerResponse.json()) as { id: string }
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.getByRole('link', { name: 'Trabajos', exact: true }).click()
  await page.getByRole('button', { name: '+ Nuevo trabajo', exact: true }).click()
  const code = `VIAJE-${unique}`.toUpperCase()
  await page.getByLabel(/Código del trabajo/).fill(code)
  await page.getByLabel(/^Cliente/).selectOption(customer.id)
  await expect(page.getByLabel(/Forma de cobro/)).toHaveCount(0)
  await page.getByLabel(/Tipo de servicio/).selectOption('Vagoneta')
  await expect(page.getByLabel(/Forma de cobro/)).toHaveValue('Hora')
  await page.getByLabel(/Forma de cobro/).selectOption('Viaje')
  await expect(page.getByLabel('Horas completas', { exact: true })).toHaveCount(0)
  await page.getByLabel(/Cantidad de viajes/).fill('3')
  await page.getByLabel(/Precio por viaje/).fill('2.000,50')
  await page.getByLabel(/IVA/).fill('13')
  await expect(page.getByRole('dialog')).toContainText('₡6.781,70')
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  const creation = page.waitForResponse(
    (r) => r.url().endsWith('/api/trabajos') && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Registrar trabajo', exact: true }).click()
  const response = await creation
  expect(response.status()).toBe(201)
  const work = (await response.json()) as {
    id: string
    montoTotal: number
    modalidadCobro: string
    cantidadViajes: number
  }
  expect(work.montoTotal).toBe(6781.7)
  expect(work.modalidadCobro).toBe('Viaje')
  expect(work.cantidadViajes).toBe(3)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar trabajos', exact: true }).fill(code)
  const row = page.getByRole('row').filter({ hasText: code })
  await expect(row).toContainText('3 viajes')
  await expect(row).toContainText('₡6.781,70')
  await page.reload()
  await page.getByRole('searchbox', { name: 'Buscar trabajos', exact: true }).fill(code)
  await page.getByRole('button', { name: `Ver ${code} ${name}`, exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('3 viajes')
  await expect(page.getByRole('dialog')).toContainText('₡2.000,50')
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await page.getByRole('button', { name: `Editar ${code}`, exact: true }).click()
  await expect(page.getByLabel(/Forma de cobro/)).toHaveValue('Viaje')
  await expect(page.getByLabel(/Cantidad de viajes/)).toHaveValue('3')
  await page.getByLabel(/Cantidad de viajes/).fill('2')
  const editTrips = page.waitForResponse(
    (r) => r.url().endsWith(`/api/trabajos/${work.id}`) && r.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  expect((await editTrips).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(row).toContainText('2 viajes')
  await expect(row).toContainText('₡4.521,13')
  await page.getByRole('button', { name: `Editar ${code}`, exact: true }).click()
  await page.getByLabel(/Forma de cobro/).selectOption('Hora')
  await page.getByLabel('Horas completas', { exact: true }).fill('2')
  await page.getByLabel('Minutos', { exact: true }).fill('30')
  await page.getByLabel(/Tarifa por hora/).fill('2.000,50')
  const editHours = page.waitForResponse(
    (r) => r.url().endsWith(`/api/trabajos/${work.id}`) && r.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  expect((await editHours).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(row).toContainText('2 h 30 min')
  await expect(row).toContainText('₡5.651,41')
  const persisted = await (await page.request.get(`/api/trabajos/${work.id}`, { headers })).json()
  expect(persisted.modalidadCobro).toBe('Hora')
  expect(persisted.cantidadViajes).toBeNull()
  expect(persisted.tarifaPorViaje).toBeNull()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
