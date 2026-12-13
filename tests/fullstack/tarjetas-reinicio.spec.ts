import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'

test('reinicia una tarjeta con confirmación, conserva las otras y muestra solo gastos nuevos pendientes', async ({
  page,
}, testInfo) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const logging = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = await (await logging).json()
  const headers = { Authorization: `Bearer ${accessToken}` }
  const unique = crypto.randomUUID().slice(0, 8)
  async function card(nombre: string) {
    const response = await page.request.post('/api/tarjetas/catalogo', {
      headers,
      data: {
        nombre: `${nombre} ${unique}`,
        banco: 'Banco de prueba',
        ultimosCuatroDigitos: '1234',
      },
    })
    expect(response.status()).toBe(201)
    return (await response.json()) as { id: string; codigo: string; nombre: string }
  }
  const primera = await card('Tarjeta cierre')
  const segunda = await card('Tarjeta sin cierre')
  async function gasto(codigo: string, descripcion: string, monto: number, estado = 'Pendiente') {
    const response = await page.request.post('/api/tarjetas', {
      headers,
      data: {
        operacionId: crypto.randomUUID(),
        tipoTarjeta: codigo,
        fechaConsumo: fechaHoyCostaRica(),
        descripcionComercio: `${descripcion} ${unique}`,
        detalleAsignacion: null,
        monto,
        estado,
      },
    })
    expect(response.status()).toBe(201)
    return (await response.json()) as { id: string }
  }
  await gasto(primera.codigo, 'Gasto visible', 100)
  await gasto(primera.codigo, 'Gasto oculto por filtro', 200)
  await gasto(primera.codigo, 'Gasto pagado', 300, 'Pagado')
  const anulado = await gasto(primera.codigo, 'Gasto anulado', 400)
  expect(
    (
      await page.request.patch(`/api/tarjetas/${anulado.id}/anular`, {
        headers,
        data: { motivo: 'Duplicado' },
      })
    ).status(),
  ).toBe(200)
  await gasto(segunda.codigo, 'Gasto de otra tarjeta', 50)
  await page.goto('/tarjetas')
  const catalogo = page.getByRole('region', { name: 'Mis tarjetas de crédito', exact: true })
  const directory = page.getByRole('region', {
    name: 'Directorio de consumos de tarjeta',
    exact: true,
  })
  const search = page.getByRole('searchbox', { name: 'Buscar registros', exact: true })
  await search.fill(unique)
  await expect(
    directory.getByRole('row').filter({ hasText: `Gasto visible ${unique}` }),
  ).toBeVisible()
  await expect(
    directory.getByRole('row').filter({ hasText: `Gasto pagado ${unique}` }),
  ).toHaveCount(0)
  await expect(
    directory.getByRole('row').filter({ hasText: `Gasto anulado ${unique}` }),
  ).toHaveCount(0)
  await search.fill(`Gasto visible ${unique}`)
  const resetButton = catalogo.getByRole('button', {
    name: `Reiniciar gastos de ${primera.nombre}`,
    exact: true,
  })
  await resetButton.click()
  let modal = page.getByRole('dialog', { name: 'Reiniciar gastos de la tarjeta', exact: true })
  await expect(modal).toContainText(primera.nombre)
  await expect(modal).toContainText('incluidos los que no se ven por los filtros')
  await expect(modal.getByRole('button', { name: 'Cancelar', exact: true })).toBeFocused()
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  await modal.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(resetButton).toBeFocused()
  let actual = await (
    await page.request.get(`/api/tarjetas?categoria=${primera.codigo}`, { headers })
  ).json()
  expect(actual.totalCount).toBe(2)
  expect(actual.totalVigente).toBe(300)
  await resetButton.click()
  modal = page.getByRole('dialog', { name: 'Reiniciar gastos de la tarjeta', exact: true })
  const closing = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/tarjetas/catalogo/${primera.id}/reiniciar-gastos` &&
      r.request().method() === 'POST',
  )
  await modal.getByRole('button', { name: 'Sí, reiniciar gastos', exact: true }).click()
  const closed = await closing
  expect(closed.status()).toBe(200)
  expect(closed.request().postDataJSON()).toEqual({ confirmado: true })
  expect((await closed.json()).consumosCerrados).toBe(4)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    directory.getByText('No hay registros en este filtro.', { exact: true }),
  ).toBeVisible()
  await expect(catalogo).toContainText('Gastos reiniciados')
  await expect(resetButton).toBeDisabled()
  actual = await (
    await page.request.get(`/api/tarjetas?categoria=${primera.codigo}`, { headers })
  ).json()
  expect(actual.totalCount).toBe(0)
  expect(actual.totalVigente).toBe(0)
  const otra = await (
    await page.request.get(`/api/tarjetas?categoria=${segunda.codigo}`, { headers })
  ).json()
  expect(otra.totalCount).toBe(1)
  expect(otra.totalVigente).toBe(50)
  await page.getByRole('button', { name: '+ Nuevo consumo', exact: true }).click()
  modal = page.getByRole('dialog', { name: 'Nuevo consumo', exact: true })
  await modal.getByLabel('Tarjeta *', { exact: true }).selectOption(primera.codigo)
  await modal.getByLabel('Comercio o concepto *', { exact: true }).fill(`Nuevo período ${unique}`)
  await modal.getByLabel('Monto (₡) *', { exact: true }).fill('15,50')
  await modal.getByRole('button', { name: 'Guardar consumo', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await search.fill(unique)
  await expect(
    directory.getByRole('row').filter({ hasText: `Nuevo período ${unique}` }),
  ).toContainText('₡15,50')
  await expect(
    directory.getByRole('row').filter({ hasText: `Gasto visible ${unique}` }),
  ).toHaveCount(0)
  await expect(
    directory.getByRole('row').filter({ hasText: `Gasto oculto por filtro ${unique}` }),
  ).toHaveCount(0)
  await expect(
    directory.getByRole('row').filter({ hasText: `Gasto de otra tarjeta ${unique}` }),
  ).toBeVisible()
  await expect(resetButton).toBeEnabled()
  await page.reload()
  await page
    .getByRole('searchbox', { name: 'Buscar registros', exact: true })
    .fill(`Nuevo período ${unique}`)
  await expect(
    directory.getByRole('row').filter({ hasText: `Nuevo período ${unique}` }),
  ).toContainText('Pendiente')
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('tarjeta-reiniciada.png'), fullPage: true })
})
