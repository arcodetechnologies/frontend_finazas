import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('Vagoneta suma material por viaje y hora, permite editarlo y lo detalla en el documento de cobro', async ({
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
  const customerResponse = await page.request.post('/api/clientes', {
    headers,
    data: { nombreCompleto: `Material ${unique}`, telefono: '88887777' },
  })
  expect(customerResponse.status()).toBe(201)
  const customer = (await customerResponse.json()) as { id: string }
  await page.goto('/trabajos')
  await page.getByRole('button', { name: '+ Nuevo trabajo', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Nuevo trabajo', exact: true })
  await expect(dialog.getByLabel(/Código del trabajo/)).toBeEnabled()
  const code = `MAT-${unique.toUpperCase()}`
  await dialog.getByLabel(/Código del trabajo/).fill(code)
  await dialog
    .getByLabel('Buscar cliente por nombre, teléfono o correo', { exact: true })
    .fill(unique)
  await expect(
    dialog
      .getByLabel('Cliente *', { exact: true })
      .getByRole('option', { name: `Material ${unique}` }),
  ).toHaveCount(1)
  await dialog.getByLabel('Cliente *', { exact: true }).selectOption(customer.id)
  await expect(
    dialog.getByRole('checkbox', { name: 'Agregar materiales', exact: true }),
  ).toHaveCount(0)
  await dialog.getByLabel('Tipo de servicio *', { exact: true }).selectOption('Vagoneta')
  await dialog.getByLabel('Forma de cobro *', { exact: true }).selectOption('Viaje')
  await dialog.getByLabel('Cantidad de viajes *', { exact: true }).fill('5')
  await dialog.getByLabel('Precio por viaje *', { exact: true }).fill('20.000')
  await dialog.getByLabel('IVA (%)', { exact: true }).fill('13')
  await dialog.getByRole('checkbox', { name: 'Agregar materiales', exact: true }).check()
  await dialog.getByLabel('Material 1 *', { exact: true }).fill('Material rojo')
  await dialog.getByLabel('Cantidad de material 1 *', { exact: true }).fill('10')
  await dialog.getByLabel('Precio unitario del material 1 *', { exact: true }).fill('5.000')
  await dialog.getByRole('button', { name: '+ Agregar otro material', exact: true }).click()
  await dialog.getByLabel('Material 2 *', { exact: true }).fill('Lastre')
  await dialog.getByLabel('Cantidad de material 2 *', { exact: true }).fill('2')
  await dialog.getByLabel('Precio unitario del material 2 *', { exact: true }).fill('8.000')
  await expect(dialog.locator('.trabajo-preview')).toContainText('₡187.580,00')
  const saving = page.waitForResponse(
    (r) => r.url().endsWith('/api/trabajos') && r.request().method() === 'POST',
  )
  await dialog.getByRole('button', { name: 'Registrar trabajo', exact: true }).click()
  const saved = await saving
  expect(saved.status(), await saved.text()).toBe(201)
  expect(saved.request().postDataJSON().materiales).toEqual([
    { nombre: 'Material rojo', cantidad: 10, precioUnitario: 5000 },
    { nombre: 'Lastre', cantidad: 2, precioUnitario: 8000 },
  ])
  const work = (await saved.json()) as { id: string; montoTotal: number }
  expect(work.montoTotal).toBe(187580)
  await expect(dialog).not.toBeVisible()
  await page.getByRole('button', { name: `Editar ${code}`, exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Editar trabajo', exact: true })
  await edit.getByLabel('Forma de cobro *', { exact: true }).selectOption('Hora')
  await expect(edit.getByLabel('Material 1 *', { exact: true })).toHaveValue('Material rojo')
  await expect(edit.getByLabel('Cantidad de material 1 *', { exact: true })).toHaveValue('10')
  await edit.getByLabel('Horas completas', { exact: true }).fill('2')
  await edit.getByLabel('Minutos', { exact: true }).fill('30')
  await edit.getByLabel('Tarifa por hora *', { exact: true }).fill('20.000')
  await edit.getByLabel('Cantidad de material 1 *', { exact: true }).fill('3')
  await edit.getByLabel('Precio unitario del material 1 *', { exact: true }).fill('10.000')
  await expect(edit.locator('.trabajo-preview')).toContainText('₡108.480,00')
  const editing = page.waitForResponse(
    (r) => r.url().endsWith(`/api/trabajos/${work.id}`) && r.request().method() === 'PUT',
  )
  await edit.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  expect((await editing).status()).toBe(200)
  await expect(edit).not.toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: `Ver ${code} Material ${unique}`, exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Material: Material rojo')
  await expect(page.getByRole('dialog')).toContainText('₡30.000,00')
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await page.goto('/reportes')
  await page.getByRole('searchbox', { name: 'Buscar trabajo', exact: true }).fill(unique)
  await expect(page.locator('.gestion-table')).toContainText('Material rojo')
  await expect(page.getByRole('region', { name: 'Totales del reporte' })).toContainText(
    '₡108.480,00',
  )
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar reporte PDF', exact: true }).click()
  const download = await downloading
  await download.saveAs(testInfo.outputPath('cobro-con-material.pdf'))
  const pdf = (await readFile(testInfo.outputPath('cobro-con-material.pdf'))).toString('ascii')
  expect(pdf).toContain('Material: Material rojo')
  expect(pdf).toContain('30.000,00')
  expect(pdf).toContain('50.000,00')
  expect(pdf).toContain('108.480,00')
  expect(pdf).toContain('Material: Lastre')
  expect(pdf).not.toContain('ABONADO')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.goto('/trabajos')
  await page.getByRole('button', { name: `Editar ${code}`, exact: true }).click()
  await expect(page.getByLabel('Material 2 *', { exact: true })).toHaveValue('Lastre')
  await page.getByRole('button', { name: 'Quitar material 1', exact: true }).click()
  await expect(page.getByLabel('Material 1 *', { exact: true })).toHaveValue('Lastre')
  await expect(page.locator('.trabajo-preview')).toContainText('₡74.580,00')
  await page.getByRole('checkbox', { name: 'Agregar materiales', exact: true }).uncheck()
  await expect(page.getByLabel('Material 1 *', { exact: true })).toHaveCount(0)
  await expect(page.locator('.trabajo-preview')).toContainText('₡56.500,00')
  const removing = page.waitForResponse(
    (r) => r.url().endsWith(`/api/trabajos/${work.id}`) && r.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  const removed = await removing
  expect(removed.status()).toBe(200)
  expect((await removed.json()).materiales).toEqual([])
})
