import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { formatearColones } from '../../src/shared/format/colones'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'

type ResumenIva = {
  ivaPorPagar: number
  totalCuentas: number
  loQueTengoSinIva: number
  totalFacturado: number
  ivaResetAt: string | null
}

test('El IVA se reserva al pagar completo, el corte paga cada cuenta y User solo ve su resumen', async ({
  page,
  browser,
}, testInfo) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = (await (await login).json()) as { accessToken: string }
  const headers = { Authorization: `Bearer ${accessToken}` }
  const unique = crypto.randomUUID().slice(0, 8)
  const customer = await page.request.post('/api/clientes', {
    headers,
    data: { nombreCompleto: `IVA ${unique}`, telefono: '88887777' },
  })
  expect(customer.status()).toBe(201)
  const { id: clienteId } = (await customer.json()) as { id: string }
  const account = await page.request.post('/api/cuentas', {
    headers,
    data: { nombreCuenta: `Caja IVA ${unique}`, montoInicial: 10000, tipoCuenta: 'Efectivo' },
  })
  expect(account.status(), await account.text()).toBe(201)
  const { id: cuentaId } = (await account.json()) as { id: string }

  // Pago inmediato de 1.000 + 13%: el IVA queda reservado en el fondo global.
  const created = await page.request.post('/api/trabajos', {
    headers,
    data: {
      codigoTrabajo: `IVA-${unique}-PAGADO`,
      clienteId,
      tipoServicio: 'BackHoe',
      fechaTrabajo: '2025-01-10',
      cantidadHoras: 1,
      tarifaPorHora: 1000,
      porcentajeIva: 13,
      pagadoInmediato: true,
      cuentaId,
    },
  })
  expect(created.status(), await created.text()).toBe(201)
  const work = (await created.json()) as { id: string }
  const oldWork = await (await page.request.get(`/api/trabajos/${work.id}`, { headers })).json()
  const before = (await (
    await page.request.get('/api/estadisticas/resumen', { headers })
  ).json()) as ResumenIva
  expect(before.ivaPorPagar).toBeGreaterThanOrEqual(130)

  await page.goto('/dashboard')
  const panel = page.getByRole('region', { name: 'Control de IVA', exact: true })
  const card = (name: string) =>
    panel.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) })
  const iva = card('IVA por pagar').locator('.stat-value')
  const net = card('Lo que tengo (sin IVA)').locator('.stat-value')
  await expect(iva).toHaveText(formatearColones(before.ivaPorPagar))
  await expect(net).toHaveText(formatearColones(before.totalCuentas - before.ivaPorPagar))

  await page.getByRole('button', { name: 'Reiniciar contador de IVA', exact: true }).click()
  let dialog = page.getByRole('dialog', { name: 'Reiniciar contador de IVA', exact: true })
  const confirm = page.getByRole('button', { name: 'Sí, reiniciar IVA', exact: true })
  await expect(confirm).toBeDisabled()
  await dialog.getByLabel('Escribe corte para confirmar', { exact: true }).fill('cort')
  await expect(confirm).toBeDisabled()
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(iva).toHaveText(formatearColones(before.ivaPorPagar))

  await page.getByRole('button', { name: 'Reiniciar contador de IVA', exact: true }).click()
  dialog = page.getByRole('dialog', { name: 'Reiniciar contador de IVA', exact: true })
  await expect(dialog.getByLabel('Escribe corte para confirmar', { exact: true })).toHaveValue('')
  await dialog.getByLabel('Escribe corte para confirmar', { exact: true }).fill('corte')
  const reset = page.waitForResponse((r) => r.url().endsWith('/api/estadisticas/iva/reiniciar'))
  await confirm.click()
  const response = await reset
  expect(response.status(), await response.text()).toBe(200)
  expect(response.request().postDataJSON()).toEqual({
    ivaResetAtAnterior: before.ivaResetAt,
    confirmacion: 'corte',
  })
  const cut = (await response.json()) as ResumenIva
  expect(cut.ivaPorPagar).toBe(0)
  // Pagar el fondo saca de las cuentas exactamente el IVA reservado.
  expect(cut.totalFacturado).toBe(before.totalFacturado - before.ivaPorPagar)
  expect(cut.loQueTengoSinIva).toBe(before.totalCuentas - before.ivaPorPagar)
  await expect(dialog).toHaveCount(0)
  await expect(iva).toHaveText('₡0,00')
  await expect(net).toHaveText(formatearColones(cut.totalCuentas))
  await expect(
    page.getByRole('status').filter({ hasText: 'Contador de IVA reiniciado' }),
  ).toBeVisible()
  await expect(panel.getByText(/^Último corte:/)).toBeVisible()
  expect(await (await page.request.get(`/api/trabajos/${work.id}`, { headers })).json()).toEqual(
    oldWork,
  )
  const accountsAfterCut = (await (await page.request.get('/api/cuentas', { headers })).json()) as {
    id: string
    saldoActual: number
  }[]
  expect(accountsAfterCut.find((c) => c.id === cuentaId)?.saldoActual).toBe(11000)

  await page.reload()
  await expect(iva).toHaveText('₡0,00')
  await expect(panel.getByText(/^Último corte:/)).toBeVisible()

  // Un trabajo sin pagar no reserva IVA; al pagarlo completo sí, y al borrar el abono se libera.
  const pending = await page.request.post('/api/trabajos', {
    headers,
    data: {
      codigoTrabajo: `IVA-${unique}-NUEVO`,
      clienteId,
      tipoServicio: 'BackHoe',
      fechaTrabajo: fechaHoyCostaRica(),
      cantidadHoras: 1,
      tarifaPorHora: 2000,
      porcentajeIva: 13,
    },
  })
  expect(pending.status(), await pending.text()).toBe(201)
  const pendingWork = (await pending.json()) as { id: string }
  await page.getByRole('button', { name: 'Actualizar resumen', exact: true }).click()
  await expect(iva).toHaveText('₡0,00')

  const payment = await page.request.post('/api/abonos', {
    headers,
    data: {
      operacionId: crypto.randomUUID(),
      clienteId,
      trabajoId: pendingWork.id,
      cuentaId,
      fechaAbono: fechaHoyCostaRica(),
      montoAbono: 2260,
    },
  })
  expect(payment.status(), await payment.text()).toBe(201)
  const abono = (await payment.json()) as { id: string }
  await page.getByRole('button', { name: 'Actualizar resumen', exact: true }).click()
  await expect(iva).toHaveText('₡260,00')
  await expect(net).toHaveText(formatearColones(cut.totalCuentas + 2000))

  const reversed = await page.request.patch(`/api/abonos/${abono.id}/anular`, {
    headers,
    data: { motivo: 'Reversión del IVA de la prueba' },
  })
  expect(reversed.status(), await reversed.text()).toBe(200)
  await page.getByRole('button', { name: 'Actualizar resumen', exact: true }).click()
  await expect(iva).toHaveText('₡0,00')
  await expect(net).toHaveText(formatearColones(cut.totalCuentas))

  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await panel.screenshot({ path: testInfo.outputPath('control-iva.png') })

  // El rol User solo ve los tres cuadros; no ve el control ni puede pagar el IVA.
  const roles = (await (await page.request.get('/api/usuarios/roles', { headers })).json()) as {
    id: string
    nombre: string
  }[]
  const userRole = roles.find((r) => r.nombre === 'User')!
  const email = `iva-lectura-${unique}@example.test`
  const user = await page.request.post('/api/usuarios', {
    headers,
    data: {
      nombreCompleto: `Lectura IVA ${unique}`,
      email,
      rolId: userRole.id,
      password: 'LecturaSoloIva123!',
    },
  })
  expect(user.status(), await user.text()).toBe(201)
  const readerContext = await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  try {
    const reader = await readerContext.newPage()
    await reader.goto('/login')
    await reader.getByLabel('Correo electrónico', { exact: true }).fill(email)
    await reader.getByLabel('Contraseña', { exact: true }).fill('LecturaSoloIva123!')
    const readerLogin = reader.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
    await reader.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
    const readerToken = (await (await readerLogin).json()) as { accessToken: string }
    const userSummary = reader.getByRole('region', {
      name: 'Resumen visible para User',
      exact: true,
    })
    await expect(userSummary).toBeVisible()
    await expect(userSummary.locator('.stat-card')).toHaveCount(3)
    await expect(reader.getByRole('region', { name: 'Control de IVA', exact: true })).toHaveCount(0)
    await expect(reader.getByRole('heading', { name: 'IVA por pagar', exact: true })).toHaveCount(0)
    await expect(
      reader.getByRole('button', { name: 'Reiniciar contador de IVA', exact: true }),
    ).toHaveCount(0)
    const shared = (await (
      await reader.request.get('/api/estadisticas/resumen', {
        headers: { Authorization: `Bearer ${readerToken.accessToken}` },
      })
    ).json()) as { ivaResetAt: string }
    expect(shared.ivaResetAt).toBe(cut.ivaResetAt)
    const forbidden = await reader.request.post('/api/estadisticas/iva/reiniciar', {
      headers: { Authorization: `Bearer ${readerToken.accessToken}` },
      data: { ivaResetAtAnterior: cut.ivaResetAt, confirmacion: 'corte' },
    })
    expect(forbidden.status()).toBe(403)
  } finally {
    await readerContext.close()
  }
})
