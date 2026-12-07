import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'

test('los botones de Abonos permiten editar y eliminar con confirmación y saldos correctos', async ({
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
    expect(response.status()).toBe(201)
    return (await response.json()) as { id: string }
  }
  const account = await create('cuentas', { nombreCuenta: `Caja abono ${unique}` })
  const bank = await create('cuentas', { nombreCuenta: `Banco abono ${unique}` })
  const customer = await create('clientes', {
    nombreCompleto: `Cliente abono ${unique}`,
    telefono: '88887777',
  })
  const code = `TRB-ABED-${unique}`.toUpperCase()
  const work = await create('trabajos', {
    codigoTrabajo: code,
    clienteId: customer.id,
    tipoServicio: 'BackHoe',
    fechaTrabajo: fechaHoyCostaRica(),
    cantidadHoras: 1,
    tarifaPorHora: 2000,
    porcentajeIva: 0,
  })
  const payment = await create('abonos', {
    operacionId: crypto.randomUUID(),
    clienteId: customer.id,
    trabajoId: work.id,
    cuentaId: account.id,
    fechaAbono: fechaHoyCostaRica(),
    montoAbono: 500,
    nota: `Pago ${unique}`,
  })
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.getByRole('link', { name: 'Abonos', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(code)
  const row = page.getByRole('row').filter({ hasText: code })
  const edit = row.getByRole('button', { name: `Editar registro ${payment.id}`, exact: true })
  await expect(edit).toHaveCSS('background-color', 'rgb(37, 99, 235)')
  await edit.click()
  const modal = page.getByRole('dialog', { name: 'Editar abono', exact: true })
  await expect(modal.getByLabel('Monto del abono *', { exact: true })).toBeVisible()
  await expect(modal).toContainText(code)
  await modal.getByLabel('Monto del abono *', { exact: true }).fill('1.000,50')
  await modal.getByLabel('Cuenta que recibe el abono *', { exact: true }).selectOption(bank.id)
  await modal
    .getByLabel('Nota o comprobante (opcional)', { exact: true })
    .fill(`Comprobante corregido ${unique}`)
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  const saved = page.waitForResponse(
    (r) => r.url().endsWith(`/api/abonos/${payment.id}`) && r.request().method() === 'PUT',
  )
  await modal.getByRole('button', { name: 'Guardar cambios del abono', exact: true }).click()
  expect((await saved).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(row).toContainText('₡1.000,50')
  expect(
    (await (await page.request.get(`/api/trabajos/${work.id}`, { headers })).json()).montoAbonado,
  ).toBe(1000.5)
  const accounts = (await (await page.request.get('/api/cuentas', { headers })).json()) as {
    id: string
    saldoActual: number
  }[]
  expect(accounts.find((a) => a.id === account.id)?.saldoActual).toBe(0)
  expect(accounts.find((a) => a.id === bank.id)?.saldoActual).toBe(1000.5)
  const remove = row.getByRole('button', { name: `Eliminar abono ${payment.id}`, exact: true })
  await remove.click()
  await expect(page.getByRole('dialog', { name: 'Eliminar abono', exact: true })).toHaveCount(1)
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  expect(
    (await (await page.request.get(`/api/abonos/${payment.id}`, { headers })).json()).anulado,
  ).toBe(false)
  await remove.click()
  await page
    .getByLabel('Motivo de anulación *', { exact: true })
    .fill('Pago ingresado por duplicado')
  const deleted = page.waitForResponse(
    (r) => r.url().endsWith(`/api/abonos/${payment.id}`) && r.request().method() === 'DELETE',
  )
  await page.getByRole('button', { name: 'Sí, eliminar abono', exact: true }).click()
  expect((await deleted).status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(row).toHaveCount(0)
  expect((await page.request.get(`/api/abonos/${payment.id}`, { headers })).status()).toBe(404)
  expect(
    (await (await page.request.get(`/api/trabajos/${work.id}`, { headers })).json()).montoAbonado,
  ).toBe(0)
  const finalAccounts = (await (await page.request.get('/api/cuentas', { headers })).json()) as {
    id: string
    saldoActual: number
  }[]
  expect(finalAccounts.find((a) => a.id === bank.id)?.saldoActual).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
