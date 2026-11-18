import { expect, test } from '@playwright/test'

test('clientes usa modales, confirma acciones y protege el historial con PostgreSQL real', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = (await (await login).json()) as { accessToken: string }
  const headers = { Authorization: `Bearer ${accessToken}` }
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.getByRole('link', { name: 'Clientes', exact: true }).click()
  const name = `Cliente modal ${crypto.randomUUID().slice(0, 8)}`
  const nuevo = page.getByRole('button', { name: '+ Nuevo cliente', exact: true })
  await nuevo.click()
  const dialog = page.getByRole('dialog', { name: 'Nuevo cliente', exact: true })
  await expect(dialog.getByLabel(/Nombre completo/)).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Cerrar ventana' })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Agregar cliente', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(nuevo).toBeFocused()
  await nuevo.click()
  await page.getByLabel(/Nombre completo/).fill(name)
  await page.getByLabel(/^Teléfono/).fill('88887777')
  const created = page.waitForResponse(
    (r) => r.url().endsWith('/api/clientes') && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Agregar cliente', exact: true }).click()
  const createResponse = await created
  expect(createResponse.status()).toBe(201)
  const { id } = (await createResponse.json()) as { id: string }
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar clientes' }).fill(name)
  await page.getByRole('button', { name: `Editar a ${name}`, exact: true }).click()
  await expect(page.getByLabel(/Nombre completo/)).toHaveValue(name)
  const editedName = `${name} editado`
  await page.getByLabel(/Nombre completo/).fill(editedName)
  await page.getByLabel(/Notas internas/).fill('Contacto de revisión')
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  const row = page.getByRole('row').filter({ hasText: editedName })
  await expect(row).toBeVisible()
  const clientName = page.getByRole('button', { name: `Ver ${editedName}`, exact: true })
  await expect(clientName).toHaveCSS('color', 'rgb(17, 24, 39)')

  await page.getByRole('button', { name: `Desactivar a ${editedName}`, exact: true }).click()
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  expect((await (await page.request.get(`/api/clientes/${id}`, { headers })).json()).activo).toBe(
    true,
  )
  await page.getByRole('button', { name: `Desactivar a ${editedName}`, exact: true }).click()
  await page.getByRole('button', { name: 'Sí, desactivar cliente', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Cliente desactivado.' })).toBeVisible()
  await page.getByLabel('Filtrar por estado').selectOption('todos')
  await expect(row).toContainText('Inactivo')
  await page.getByRole('button', { name: `Activar a ${editedName}`, exact: true }).click()
  await page.getByRole('button', { name: 'Sí, activar cliente', exact: true }).click()
  await expect(row).toContainText('Activo')

  await page.getByRole('button', { name: `Eliminar a ${editedName}`, exact: true }).click()
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  expect((await page.request.get(`/api/clientes/${id}`, { headers })).status()).toBe(200)
  await page.getByRole('button', { name: `Eliminar a ${editedName}`, exact: true }).click()
  const deleted = page.waitForResponse(
    (r) => r.url().endsWith(`/api/clientes/${id}`) && r.request().method() === 'DELETE',
  )
  await page.getByRole('button', { name: 'Sí, eliminar cliente', exact: true }).click()
  expect((await deleted).status()).toBe(204)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(clientName).toHaveCount(0)
  expect((await page.request.get(`/api/clientes/${id}`, { headers })).status()).toBe(404)

  // A quotation alone is history. Use a new synthetic client in this isolated test database.
  const linkedName = `Cliente historial ${crypto.randomUUID().slice(0, 8)}`
  const linked = await page.request.post('/api/clientes', {
    headers,
    data: { nombreCompleto: linkedName, telefono: '88887777' },
  })
  expect(linked.status()).toBe(201)
  const linkedClient = (await linked.json()) as { id: string }
  const quote = await page.request.post('/api/cotizaciones', {
    headers,
    data: {
      operacionId: crypto.randomUUID(),
      clienteId: linkedClient.id,
      fecha: '2026-11-01',
      validezDias: 15,
      porcentajeIva: 0,
      items: [{ equipo: 'BackHoe', cantidadHoras: 1, tarifaPorHora: 2000 }],
    },
  })
  expect(quote.status()).toBe(201)
  const quoteId = (await quote.json()).id as string
  await page.getByRole('searchbox', { name: 'Buscar clientes' }).fill(linkedName)
  await page.getByRole('button', { name: `Eliminar a ${linkedName}`, exact: true }).click()
  await page.getByRole('button', { name: 'Sí, eliminar cliente', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('historial')
  await page.getByRole('button', { name: 'Desactivar en su lugar', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Desactivar cliente', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sí, desactivar cliente', exact: true }).click()
  await expect(page.getByRole('row').filter({ hasText: linkedName })).toContainText('Inactivo')
  const savedClient = await page.request.get(`/api/clientes/${linkedClient.id}`, { headers })
  expect(savedClient.status()).toBe(200)
  expect((await savedClient.json()).activo).toBe(false)
  const savedQuote = await page.request.get(`/api/cotizaciones/${quoteId}`, { headers })
  expect(savedQuote.status()).toBe(200)
  expect((await savedQuote.json()).items).toHaveLength(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
