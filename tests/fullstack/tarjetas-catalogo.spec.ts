import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('permite agregar, editar y eliminar tarjetas conservando sus consumos anteriores', async ({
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
  const more = page.locator('.mobile-more')
  if (await more.isVisible()) await more.locator('summary').click()
  await page.getByRole('link', { name: 'Tarjetas', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Tarjetas de crédito', level: 1, exact: true }),
  ).toBeVisible()
  const unique = crypto.randomUUID().slice(0, 8)
  const name = `Tarjeta personal ${unique}`
  const catalog = page.getByRole('region', { name: 'Mis tarjetas de crédito', exact: true })
  const newCard = page.getByRole('button', { name: '+ Nueva tarjeta', exact: true })
  await newCard.click()
  let modal = page.getByRole('dialog', { name: 'Nueva tarjeta de crédito', exact: true })
  await modal.getByLabel('Nombre de la tarjeta *', { exact: true }).fill(name)
  await modal.getByLabel('Banco o entidad *', { exact: true }).fill('Banco Nacional')
  await modal.getByLabel('Últimos cuatro dígitos (opcional)', { exact: true }).fill('0123')
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  const creating = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === '/api/tarjetas/catalogo' && r.request().method() === 'POST',
  )
  await modal.getByRole('button', { name: 'Guardar tarjeta', exact: true }).click()
  const created = await creating
  expect(created.status()).toBe(201)
  const card = (await created.json()) as { id: string; codigo: string }
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(catalog.getByRole('row').filter({ hasText: name })).toContainText('•••• 0123')
  await catalog.getByRole('button', { name: `Editar tarjeta ${name}`, exact: true }).click()
  modal = page.getByRole('dialog', { name: 'Editar tarjeta', exact: true })
  await expect(modal.getByLabel('Últimos cuatro dígitos (opcional)', { exact: true })).toHaveValue(
    '0123',
  )
  const editedName = name + ' actualizada'
  await modal.getByLabel('Nombre de la tarjeta *', { exact: true }).fill(editedName)
  const editing = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/tarjetas/catalogo/${card.id}` &&
      r.request().method() === 'PUT',
  )
  await modal.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  expect((await editing).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: '+ Nuevo consumo', exact: true }).click()
  modal = page.getByRole('dialog', { name: 'Nuevo consumo', exact: true })
  await modal.getByLabel('Tarjeta *', { exact: true }).selectOption(card.codigo)
  const merchant = `Comercio tarjeta ${unique}`
  await modal.getByLabel('Comercio o concepto *', { exact: true }).fill(merchant)
  await modal.getByLabel('Monto (₡) *', { exact: true }).fill('2.500,50')
  const charging = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/tarjetas' && r.request().method() === 'POST',
  )
  await modal.getByRole('button', { name: 'Guardar consumo', exact: true }).click()
  const chargeResponse = await charging
  expect(chargeResponse.status()).toBe(201)
  const charge = (await chargeResponse.json()) as { id: string }
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(merchant)
  await expect(page.getByRole('combobox', { name: 'Filtrar por estado', exact: true })).toHaveCount(
    0,
  )
  await page.getByRole('button', { name: `Editar registro ${charge.id}`, exact: true }).click()
  modal = page.getByRole('dialog', { name: 'Editar consumo', exact: true })
  const state = modal.getByLabel('Estado *', { exact: true })
  await expect(state.locator('option')).toHaveText(['Pendiente', 'Pagado'])
  await state.selectOption('Pagado')
  const changed = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/tarjetas/${charge.id}` && r.request().method() === 'PUT',
  )
  await modal.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  expect((await changed).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('row').filter({ hasText: merchant })).toHaveCount(0)
  const paid = await (
    await page.request.get(`/api/tarjetas?categoria=${card.codigo}&estado=Pagado`, { headers })
  ).json()
  expect(paid.items[0].id).toBe(charge.id)
  expect(paid.totalVigente).toBe(0)
  // Corregir el pago por API conserva el registro y vuelve a mostrarlo al quedar pendiente.
  const restore = await page.request.put(`/api/tarjetas/${charge.id}`, {
    headers,
    data: {
      tipoTarjeta: card.codigo,
      fechaConsumo: paid.items[0].fechaConsumo,
      descripcionComercio: merchant,
      detalleAsignacion: null,
      monto: 2500.5,
      estado: 'Pendiente',
    },
  })
  expect(restore.status()).toBe(200)
  await page.getByRole('button', { name: 'Actualizar listado', exact: true }).click()
  await expect(page.getByRole('row').filter({ hasText: merchant })).toContainText('Pendiente')
  await catalog.getByRole('button', { name: `Eliminar tarjeta ${editedName}`, exact: true }).click()
  modal = page.getByRole('dialog', { name: 'Eliminar tarjeta', exact: true })
  await expect(modal).toContainText('Los movimientos anteriores y sus importes se conservan')
  await modal.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(catalog.getByRole('row').filter({ hasText: editedName })).toBeVisible()
  await catalog.getByRole('button', { name: `Eliminar tarjeta ${editedName}`, exact: true }).click()
  const deleting = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/tarjetas/catalogo/${card.id}` &&
      r.request().method() === 'DELETE',
  )
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Sí, eliminar tarjeta', exact: true })
    .click()
  expect((await deleting).status()).toBe(204)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(catalog.getByRole('row').filter({ hasText: editedName })).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(merchant)
  const directory = page.getByRole('region', {
    name: 'Directorio de consumos de tarjeta',
    exact: true,
  })
  const history = directory.getByRole('row').filter({ hasText: merchant })
  await expect(history).toContainText(`${editedName} (eliminada)`)
  await expect(history).toContainText('₡2.500,50')
  const persisted = await (
    await page.request.get(`/api/tarjetas?categoria=${card.codigo}`, { headers })
  ).json()
  expect(persisted.totalVigente).toBe(2500.5)
  expect(persisted.items[0].tarjetaEliminada).toBe(true)
  await page.getByRole('button', { name: '+ Nuevo consumo', exact: true }).click()
  await expect(
    page.getByRole('dialog').getByRole('option').filter({ hasText: editedName }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await page.reload()
  await expect(
    page
      .getByRole('region', { name: 'Mis tarjetas de crédito', exact: true })
      .getByRole('row')
      .filter({ hasText: editedName }),
  ).toHaveCount(0)
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
