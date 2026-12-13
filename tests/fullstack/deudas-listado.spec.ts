import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'

test('Deudas oculta las anuladas y muestra primero pendientes y parciales antes de pagadas en todas las páginas', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = await (await login).json()
  const headers = { Authorization: `Bearer ${accessToken}` }
  const unique = crypto.randomUUID().slice(0, 8)
  const today = fechaHoyCostaRica()
  const past = new Date(`${today}T12:00:00Z`)
  past.setUTCDate(past.getUTCDate() - 30)
  async function create(path: string, data: unknown) {
    const response = await page.request.post(`/api/${path}`, { headers, data })
    expect(response.status(), await response.text()).toBe(201)
    return (await response.json()) as { id: string }
  }
  const cuenta = await create('cuentas', {
    nombreCuenta: `Caja deudas ${unique}`,
    montoInicial: 1000,
  })
  async function deuda(nombre: string, reciente = false) {
    return await create('deudas', {
      operacionId: crypto.randomUUID(),
      acreedor: `${nombre} ${unique}`,
      montoTotal: 100,
      fechaDeuda: reciente ? today : past.toISOString().slice(0, 10),
    })
  }
  async function pago(id: string, montoAbono: number) {
    await create(`deudas/${id}/abonos`, {
      operacionId: crypto.randomUUID(),
      cuentaId: cuenta.id,
      fechaAbono: today,
      montoAbono,
    })
  }
  for (let i = 0; i < 11; i++) await deuda(`Pendiente ${i}`)
  const parcial = await deuda('Deuda parcial')
  await pago(parcial.id, 25)
  for (let i = 0; i < 2; i++) await pago((await deuda(`Pagada ${i}`, true)).id, 100)
  const antiguaAnulada = await deuda('Anulada anteriormente', true)
  expect(
    (
      await page.request.patch(`/api/deudas/${antiguaAnulada.id}/anular`, {
        headers,
        data: { motivo: 'Registro duplicado' },
      })
    ).status(),
  ).toBe(200)
  const anular = await deuda('Deuda para anular', true)
  await page.goto('/deudas')
  const directory = page.getByRole('region', { name: 'Directorio de deudas', exact: true })
  await page.getByRole('searchbox', { name: 'Buscar registros', exact: true }).fill(unique)
  const estados = page.getByRole('combobox', { name: 'Filtrar por estado', exact: true })
  await expect(estados.getByRole('option')).toHaveText([
    'Todos los estados',
    'Pendiente',
    'Parcial',
    'Pagado',
  ])
  await expect(page.getByText('15 registros encontrados', { exact: true })).toBeVisible()
  await expect(
    directory.getByRole('row').filter({ hasText: `Anulada anteriormente ${unique}` }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: `Anular deuda ${anular.id}`, exact: true }).click()
  const modal = page.getByRole('dialog', { name: 'Anular deuda', exact: true })
  await modal.getByLabel('Motivo de anulación *', { exact: true }).fill('Conservar el historial')
  const anulando = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/deudas/${anular.id}/anular` &&
      r.request().method() === 'PATCH',
  )
  await modal.getByRole('button', { name: 'Sí, anular deuda', exact: true }).click()
  expect((await anulando).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('14 registros encontrados', { exact: true })).toBeVisible()
  await expect(
    directory.getByRole('row').filter({ hasText: `Deuda para anular ${unique}` }),
  ).toHaveCount(0)
  await expect(directory.locator('.gestion-summary')).toContainText('₡1.175,00')
  const rows = directory.locator('tbody tr')
  await expect(rows.locator('td:nth-child(5)')).toHaveText([
    'Parcial',
    ...Array<string>(9).fill('Pendiente'),
  ])
  await page.getByRole('button', { name: 'Página siguiente', exact: true }).click()
  await expect(page.getByText('Página 2 de 2', { exact: true })).toBeVisible()
  await expect(rows.locator('td:nth-child(5)')).toHaveText([
    'Pendiente',
    'Pendiente',
    'Pagado',
    'Pagado',
  ])
  await estados.selectOption('Pagado')
  await expect(page.getByText('2 registros encontrados', { exact: true })).toBeVisible()
  await expect(rows.locator('td:nth-child(5)')).toHaveText(['Pagado', 'Pagado'])
  await expect(directory.locator('.gestion-summary')).toContainText('₡0,00')
  await estados.selectOption('Parcial')
  await expect(page.getByText('1 registro encontrado', { exact: true })).toBeVisible()
  await expect(directory.locator('.gestion-summary')).toContainText('₡75,00')
  await estados.selectOption('')
  await expect(page.getByText('14 registros encontrados', { exact: true })).toBeVisible()
  expect((await page.request.get(`/api/deudas/${anular.id}/abonos`, { headers })).status()).toBe(
    200,
  )
  expect(
    (
      await (
        await page.request.get(`/api/deudas?search=${unique}&estado=Anulado`, { headers })
      ).json()
    ).totalCount,
  ).toBe(0)
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
