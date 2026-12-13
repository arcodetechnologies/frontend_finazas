import { expect, test } from '@playwright/test'

// The runner creates a separate PostgreSQL database; never execute these mutations on review data.
test('trabajos registra y edita en modales, confirma eliminar y anular y actualiza sus indicadores', async ({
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
  const name = `Cliente modal trabajos ${unique}`
  const customer = await page.request.post('/api/clientes', {
    headers,
    data: { nombreCompleto: name, telefono: '88887777' },
  })
  expect(customer.status()).toBe(201)
  const { id: clientId } = (await customer.json()) as { id: string }
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.getByRole('link', { name: 'Trabajos', exact: true }).click()
  const nuevo = page.getByRole('button', { name: '+ Nuevo trabajo', exact: true })
  await nuevo.click()
  await expect(page.getByLabel(/^Cliente/)).toBeEnabled()
  await page.getByLabel(/Código del trabajo/).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('button', { name: 'Cerrar ventana', exact: true })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('button', { name: 'Registrar trabajo', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(nuevo).toBeFocused()
  await nuevo.click()
  const code = `TRB-MODAL-${unique}`.toUpperCase()
  await page.getByLabel(/Código del trabajo/).fill(code)
  await page.getByLabel(/^Cliente/).selectOption(clientId)
  await page.getByLabel('Horas completas', { exact: true }).fill('2')
  await page.getByLabel('Minutos', { exact: true }).fill('30')
  await page.getByLabel(/Tarifa por hora/).fill('2000,50')
  await page.getByLabel(/IVA/).fill('13')
  const created = page.waitForResponse(
    (r) => r.url().endsWith('/api/trabajos') && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Registrar trabajo', exact: true }).click()
  const createdResponse = await created
  expect(createdResponse.status()).toBe(201)
  const work = (await createdResponse.json()) as { id: string; montoTotal: number }
  expect(work.montoTotal).toBe(5651.41)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar trabajos', exact: true }).fill(code)
  const stats = page.getByRole('region', { name: 'Estadísticas de trabajos', exact: true })
  const card = (label: string) =>
    stats
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: label, exact: true }) })
  await expect(card('Facturado')).toContainText('₡5.651,41')
  // Por cobrar muestra el subtotal sin IVA: 2 h 30 min x 2.000,50.
  await expect(card('Por cobrar')).toContainText('₡5.001,25')
  await expect(card('Cobrado')).toContainText('₡0,00')
  await page.getByRole('button', { name: `Editar ${code}`, exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Editar trabajo', exact: true })).toBeVisible()
  await page.getByLabel('Horas completas', { exact: true }).fill('3')
  await page.getByLabel('Minutos', { exact: true }).fill('0')
  await page.getByLabel(/IVA/).fill('0')
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card('Facturado')).toContainText('₡6.001,50')
  await expect(card('Por cobrar')).toContainText('₡6.001,50')
  await page.getByRole('button', { name: `Eliminar ${code}`, exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Eliminar trabajo', exact: true })).toContainText(
    name,
  )
  await expect(page.getByRole('button', { name: 'Cancelar', exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  expect((await page.request.get(`/api/trabajos/${work.id}`, { headers })).status()).toBe(200)
  await page.getByRole('button', { name: `Eliminar ${code}`, exact: true }).click()
  const deleted = page.waitForResponse(
    (r) => r.url().endsWith(`/api/trabajos/${work.id}`) && r.request().method() === 'DELETE',
  )
  await page.getByRole('button', { name: 'Sí, eliminar trabajo', exact: true }).click()
  expect((await deleted).status()).toBe(204)
  await expect(card('Facturado')).toContainText('₡0,00')
  await expect(card('Trabajos totales').getByText('0', { exact: true })).toBeVisible()
  expect((await page.request.get(`/api/trabajos/${work.id}`, { headers })).status()).toBe(404)
  expect((await page.request.get(`/api/clientes/${clientId}`, { headers })).status()).toBe(200)

  const secondCode = code + '-B'
  await nuevo.click()
  await expect(page.getByLabel(/Descripción/)).toHaveValue('')
  await page.getByLabel(/Código del trabajo/).fill(secondCode)
  await page.getByLabel(/^Cliente/).selectOption(clientId)
  await page.getByLabel('Horas completas', { exact: true }).fill('1')
  await page.getByLabel(/Tarifa por hora/).fill('1000')
  await page.getByRole('button', { name: 'Registrar trabajo', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar trabajos', exact: true }).fill(secondCode)
  await expect(card('Facturado')).toContainText('₡1.000,00')
  await page.getByRole('button', { name: `Anular ${secondCode}`, exact: true }).click()
  await page.getByRole('button', { name: 'Confirmar anulación', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('motivo')
  await page.getByLabel(/Motivo de la anulación/).fill('Conservar registro de prueba')
  await page.getByRole('button', { name: 'Confirmar anulación', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card('Facturado')).toContainText('₡0,00')
  await expect(card('Por cobrar')).toContainText('₡0,00')
  await expect(card('Trabajos totales')).toContainText('Incluye 1 anulados')
  await expect(
    page.getByRole('button', { name: `Eliminar ${secondCode}`, exact: true }),
  ).toBeDisabled()
  await page.getByRole('button', { name: `Ver ${secondCode} ${name}`, exact: true }).click()
  await expect(page.getByRole('heading', { name: /Anulado el/ })).toBeVisible()
  await expect(page.getByText('Conservar registro de prueba', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
