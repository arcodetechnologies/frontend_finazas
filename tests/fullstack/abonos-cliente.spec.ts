import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'

test('busca abonos por cliente y permite repartir un pago o abonar a un trabajo específico', async ({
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
  const customer = await create('clientes', {
    nombreCompleto: `Cliente reparto ${unique}`,
    telefono: '88887777',
  })
  const other = await create('clientes', {
    nombreCompleto: `Otro cliente ${unique}`,
    telefono: '88887777',
  })
  const account = await create('cuentas', { nombreCuenta: `Caja reparto ${unique}` })
  async function work(clienteId: string, code: string, amount: number, daysAgo: number) {
    const date = new Date(`${fechaHoyCostaRica()}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() - daysAgo)
    return create('trabajos', {
      codigoTrabajo: code,
      clienteId,
      tipoServicio: 'BackHoe',
      fechaTrabajo: date.toISOString().slice(0, 10),
      cantidadHoras: 1,
      tarifaPorHora: amount,
      porcentajeIva: 0,
    })
  }
  const third = await work(customer.id, `RCL-${unique}-3`, 100, 1)
  const second = await work(customer.id, `RCL-${unique}-2`, 400, 2)
  const first = await work(customer.id, `RCL-${unique}-1`, 200, 3)
  const unrelated = await work(other.id, `RCL-${unique}-OTRO`, 100, 4)
  for (const [clienteId, trabajoId, montoAbono] of [
    [customer.id, first.id, 50],
    [other.id, unrelated.id, 25],
  ])
    await create('abonos', {
      operacionId: crypto.randomUUID(),
      clienteId,
      trabajoId,
      cuentaId: account.id,
      fechaAbono: fechaHoyCostaRica(),
      montoAbono,
    })

  await page.goto('/abonos')
  const history = page.getByRole('region', { name: 'Historial de abonos' })
  await history.getByRole('searchbox', { name: 'Buscar cliente', exact: true }).fill(unique)
  await expect(
    history.getByRole('option', { name: `Cliente reparto ${unique}`, exact: true }),
  ).toBeAttached()
  await history.getByRole('combobox', { name: 'Cliente', exact: true }).selectOption(customer.id)
  await expect(history.getByText('1 registro encontrado', { exact: true })).toBeVisible()
  await expect(
    history.getByRole('cell', { name: new RegExp(`RCL-${unique.toUpperCase()}-OTRO`) }),
  ).toHaveCount(0)

  await page.locator('#nuevo-registro').click()
  const modal = page.getByRole('dialog', { name: 'Nuevo abono', exact: true })
  await modal.getByLabel('Aplicar abono a', { exact: true }).selectOption('cliente')
  await modal.getByRole('searchbox', { name: 'Buscar cliente', exact: true }).fill(unique)
  await expect(
    modal.getByRole('option', { name: `Cliente reparto ${unique}`, exact: true }),
  ).toBeAttached()
  await modal.getByLabel('Cliente *', { exact: true }).selectOption(customer.id)
  await expect(modal.getByText('3 trabajos con saldo pendiente.', { exact: true })).toBeVisible()
  await modal.getByLabel('Cuenta que recibe el abono *', { exact: true }).selectOption(account.id)
  await modal.getByLabel('Monto del abono *', { exact: true }).fill('500')
  const preview = modal.getByRole('region', { name: 'Distribución del abono', exact: true })
  const firstRow = preview.getByRole('row').filter({ hasText: `RCL-${unique.toUpperCase()}-1` })
  await expect(firstRow).toContainText('₡150,00')
  await expect(firstRow).toContainText('Pagado')
  const secondRow = preview.getByRole('row').filter({ hasText: `RCL-${unique.toUpperCase()}-2` })
  await expect(secondRow).toContainText('₡350,00')
  await expect(secondRow).toContainText('₡50,00')
  await expect(secondRow).toContainText('Parcial')
  await expect(preview.getByRole('row')).toHaveCount(3)
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  const payment = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === '/api/abonos/por-cliente' && r.request().method() === 'POST',
  )
  await modal.getByRole('button', { name: 'Registrar abono', exact: true }).click()
  expect((await payment).status()).toBe(201)
  await expect(modal).toHaveCount(0)
  await expect(history.getByText('3 registros encontrados', { exact: true })).toBeVisible()
  await expect(history.locator('.gestion-summary strong')).toHaveText('₡550,00')
  for (const [id, estado, saldoPendiente] of [
    [first.id, 'Pagado', 0],
    [second.id, 'Parcial', 50],
    [third.id, 'Pendiente', 100],
    [unrelated.id, 'Parcial', 75],
  ]) {
    const response = await page.request.get(`/api/trabajos/${id}`, { headers })
    expect(await response.json()).toMatchObject({ estado, saldoPendiente })
  }

  await page.locator('#nuevo-registro').click()
  await expect(modal.getByLabel('Aplicar abono a', { exact: true })).toHaveValue('trabajo')
  await modal
    .getByLabel('Buscar trabajo por código o cliente', { exact: true })
    .fill(`RCL-${unique}-3`)
  await expect(
    modal.getByRole('option', { name: new RegExp(`RCL-${unique.toUpperCase()}-3`) }),
  ).toBeAttached()
  await modal.getByLabel('Trabajo pendiente *', { exact: true }).selectOption(third.id)
  await modal.getByLabel('Cuenta que recibe el abono *', { exact: true }).selectOption(account.id)
  await modal.getByLabel('Monto del abono *', { exact: true }).fill('100')
  await modal.getByRole('button', { name: 'Registrar abono', exact: true }).click()
  await expect(modal).toHaveCount(0)
  await expect(history.locator('.gestion-summary strong')).toHaveText('₡650,00')
  const movements = await page.request.get(`/api/cuentas/${account.id}/movimientos`, { headers })
  expect(await movements.json()).toMatchObject({ cuenta: { saldoActual: 675 }, totalEntradas: 675 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
})
