import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'

test('Trabajos filtra por cliente exacto y fechas inclusivas con indicadores y paginación coherentes', async ({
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
  async function create(path: string, data: unknown) {
    const response = await page.request.post(`/api/${path}`, { headers, data })
    expect(response.status(), await response.text()).toBe(201)
    return (await response.json()) as { id: string }
  }
  const name = `Cliente exacto ${unique}`
  const customer = await create('clientes', { nombreCompleto: name, telefono: '88887777' })
  const other = await create('clientes', {
    nombreCompleto: `${name} adicional`,
    telefono: '88886666',
  })
  function daysAgo(days: number) {
    const date = new Date(`${fechaHoyCostaRica()}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() - days)
    return date.toISOString().slice(0, 10)
  }
  const from = daysAgo(10),
    to = daysAgo(5)
  async function work(clienteId: string, suffix: string, date: string, amount: number) {
    await create('trabajos', {
      codigoTrabajo: `FIL-${unique}-${suffix}`,
      clienteId,
      tipoServicio: 'BackHoe',
      fechaTrabajo: date,
      cantidadHoras: 1,
      tarifaPorHora: amount,
      porcentajeIva: 0,
    })
  }
  for (let i = 1; i <= 12; i++) await work(customer.id, String(i), i % 2 ? from : to, 100)
  await work(customer.id, 'ANTES', daysAgo(11), 9000)
  await work(customer.id, 'DESPUES', daysAgo(4), 8000)
  await work(other.id, 'OTRO', to, 50000)
  await page.goto('/trabajos')
  await page.getByRole('searchbox', { name: 'Buscar trabajos', exact: true }).fill(unique)
  await page
    .getByRole('searchbox', { name: 'Buscar cliente para filtrar', exact: true })
    .fill(unique)
  const filter = page.getByRole('combobox', { name: 'Filtrar por cliente', exact: true })
  await expect(filter.getByRole('option', { name, exact: true })).toBeAttached()
  await filter.selectOption(customer.id)
  await page.getByLabel('Desde', { exact: true }).fill(from)
  await page.getByLabel('Hasta', { exact: true }).fill(to)
  await expect(page.getByText('12 trabajos encontrados', { exact: true })).toBeVisible()
  const stats = page.getByRole('region', { name: 'Estadísticas de trabajos', exact: true })
  const card = (label: string) =>
    stats
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: label, exact: true }) })
  await expect(card('Facturado')).toContainText('₡1.200,00')
  await expect(card('Por cobrar')).toContainText('₡1.200,00')
  const table = page.getByRole('table')
  await expect(table.getByRole('row')).toHaveCount(11)
  await page.getByRole('button', { name: 'Página siguiente', exact: true }).click()
  await expect(page.getByText('Página 2 de 2', { exact: true })).toBeVisible()
  await expect(table.getByRole('row')).toHaveCount(3)
  await expect(card('Facturado')).toContainText('₡1.200,00')
  await page.getByLabel('Desde', { exact: true }).fill(to)
  await expect(page.getByText('6 trabajos encontrados', { exact: true })).toBeVisible()
  await expect(page.getByText('Página 1 de 1', { exact: true })).toBeVisible()
  await expect(card('Facturado')).toContainText('₡600,00')
  await filter.selectOption('')
  await expect(page.getByText('7 trabajos encontrados', { exact: true })).toBeVisible()
  await expect(card('Facturado')).toContainText('₡50.600,00')
  await filter.selectOption(customer.id)
  await page.getByLabel('Desde', { exact: true }).fill('')
  await page.getByLabel('Hasta', { exact: true }).fill('')
  await expect(page.getByText('14 trabajos encontrados', { exact: true })).toBeVisible()
  await expect(card('Facturado')).toContainText('₡18.200,00')
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
