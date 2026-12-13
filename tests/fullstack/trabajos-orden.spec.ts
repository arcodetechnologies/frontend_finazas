import { expect, test } from '@playwright/test'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'

test('Trabajos muestra pendientes y parciales antes de pagados entre todas las páginas', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = await (await login).json()
  const headers = { Authorization: `Bearer ${accessToken}` }
  const unique = crypto.randomUUID().slice(0, 8).toUpperCase()
  async function create(path: string, data: unknown) {
    const response = await page.request.post(`/api/${path}`, { headers, data })
    expect(response.status(), await response.text()).toBe(201)
    return (await response.json()) as { id: string }
  }
  const cliente = await create('clientes', {
    nombreCompleto: `Orden de trabajos ${unique}`,
    telefono: '88887777',
  })
  const cuenta = await create('cuentas', { nombreCuenta: `Caja orden ${unique}` })
  const today = fechaHoyCostaRica()
  const old = new Date(`${today}T12:00:00Z`)
  old.setUTCDate(old.getUTCDate() - 30)
  async function work(suffix: string, paid = false) {
    return await create('trabajos', {
      codigoTrabajo: `ORD-${unique}-${suffix}`,
      clienteId: cliente.id,
      tipoServicio: 'BackHoe',
      fechaTrabajo: paid ? today : old.toISOString().slice(0, 10),
      cantidadHoras: 1,
      tarifaPorHora: 1000,
      porcentajeIva: 0,
      pagadoInmediato: paid,
      cuentaId: paid ? cuenta.id : null,
    })
  }
  for (let i = 1; i <= 11; i++) await work(`PEND-${i}`)
  const parcial = await work('PARCIAL')
  await create('abonos', {
    operacionId: crypto.randomUUID(),
    clienteId: cliente.id,
    trabajoId: parcial.id,
    cuentaId: cuenta.id,
    fechaAbono: today,
    montoAbono: 100,
  })
  await work('PAGADO-1', true)
  await work('PAGADO-2', true)
  const anulado = await work('ANULADO')
  expect(
    (
      await page.request.patch(`/api/trabajos/${anulado.id}/anular`, {
        headers,
        data: { motivo: 'Trabajo no realizado' },
      })
    ).status(),
  ).toBe(200)
  await page.goto('/trabajos')
  await page.getByRole('searchbox', { name: 'Buscar trabajos', exact: true }).fill(unique)
  await expect(page.getByText('15 trabajos encontrados', { exact: true })).toBeVisible()
  const rows = page.locator('.trabajos-table tbody tr')
  await expect(rows).toHaveCount(10)
  await expect(rows.locator('td:nth-child(8)')).toHaveText([
    'Parcial',
    ...Array<string>(9).fill('Pendiente'),
  ])
  await page.getByRole('button', { name: 'Página siguiente', exact: true }).click()
  await expect(page.getByText('Página 2 de 2', { exact: true })).toBeVisible()
  await expect(rows.locator('td:nth-child(8)')).toHaveText([
    'Pendiente',
    'Pendiente',
    'Pagado',
    'Pagado',
    'Anulado',
  ])
  await page
    .getByRole('combobox', { name: 'Filtrar por estado del trabajo', exact: true })
    .selectOption('Pagado')
  await expect(page.getByText('2 trabajos encontrados', { exact: true })).toBeVisible()
  await expect(rows.locator('td:nth-child(8)')).toHaveText(['Pagado', 'Pagado'])
})
