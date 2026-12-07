import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

// El runner usa PostgreSQL temporal; estas escrituras nunca se ejecutan contra Neon.
for (const tipoServicio of ['BackHoe', 'Vagoneta']) {
  test(`${tipoServicio} permite crear y editar trabajos de solo minutos y los incluye en el reporte`, async ({
    page,
  }, testInfo) => {
    await page.goto('/login')
    await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
    await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
    const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
    await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
    const { accessToken } = (await (await login).json()) as { accessToken: string }
    const unique = crypto.randomUUID().slice(0, 8)
    const customer = await page.request.post('/api/clientes', {
      headers: { Authorization: `Bearer ${accessToken}` },
      data: { nombreCompleto: `Cliente minutos ${unique}`, telefono: '88887777' },
    })
    expect(customer.status()).toBe(201)
    const { id: clienteId } = (await customer.json()) as { id: string }
    const code = `MIN-${unique}`.toUpperCase()

    await page.goto('/trabajos')
    await page.getByRole('button', { name: '+ Nuevo trabajo', exact: true }).click()
    await expect(page.getByLabel(/^Cliente/)).toBeEnabled()
    await page.getByLabel(/Código del trabajo/).fill(code)
    await page.getByLabel(/^Cliente/).selectOption(clienteId)
    await page.getByLabel(/Tipo de servicio/).selectOption(tipoServicio)
    await page.getByLabel('Horas completas', { exact: true }).fill('')
    await page.getByLabel('Minutos', { exact: true }).fill('10')
    await page.getByLabel(/Tarifa por hora/).fill('24000')
    await page.getByLabel(/IVA/).fill('0')
    const preview = page.locator('.trabajo-preview')
    await expect(preview.getByText('₡4.000,00', { exact: true })).toHaveCount(2)
    const created = page.waitForResponse(
      (r) => r.url().endsWith('/api/trabajos') && r.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Registrar trabajo', exact: true }).click()
    const response = await created
    expect(response.status(), await response.text()).toBe(201)
    const work = (await response.json()) as {
      id: string
      cantidadHoras: number
      subtotal: number
      montoTotal: number
    }
    expect(work.cantidadHoras).toBe(0.1)
    expect(work.subtotal).toBe(4000)
    expect(work.montoTotal).toBe(4000)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('searchbox', { name: 'Buscar trabajos', exact: true }).fill(code)
    const row = page.getByRole('row').filter({ has: page.getByText(code, { exact: true }) })
    await expect(row).toContainText('0 h 10 min')
    await page.reload()
    await page.getByRole('searchbox', { name: 'Buscar trabajos', exact: true }).fill(code)
    await expect(row).toContainText('₡4.000,00')
    await page.getByRole('button', { name: `Editar ${code}`, exact: true }).click()
    await expect(page.getByLabel('Horas completas', { exact: true })).toHaveValue('0')
    await expect(page.getByLabel('Minutos', { exact: true })).toHaveValue('10')
    await page.getByLabel('Horas completas', { exact: true }).fill('')
    await page.getByLabel('Minutos', { exact: true }).fill('1')
    await page.getByLabel(/IVA/).fill('13')
    const edited = page.waitForResponse(
      (r) => r.url().endsWith(`/api/trabajos/${work.id}`) && r.request().method() === 'PUT',
    )
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
    const editedResponse = await edited
    expect(editedResponse.status(), await editedResponse.text()).toBe(200)
    expect(await editedResponse.json()).toMatchObject({
      cantidadHoras: 0.01,
      subtotal: 400,
      montoTotal: 452,
      saldoPendiente: 452,
    })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(row).toContainText('0 h 01 min')

    await page.goto('/reportes')
    await page.getByRole('searchbox', { name: 'Buscar trabajo', exact: true }).fill(code)
    const hours = page.locator('.gestion-summary').filter({
      has: page.getByRole('heading', { name: `Total de horas de ${tipoServicio}`, exact: true }),
    })
    await expect(hours.locator('strong')).toHaveText('00:01')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Descargar reporte PDF', exact: true }).click()
    const path = testInfo.outputPath(`minutos-${tipoServicio}.pdf`)
    await (await download).saveAs(path)
    const pdf = (await readFile(path)).toString('ascii')
    expect(pdf).toContain(code)
    expect(pdf).toContain('0 h 01 min')
    expect(pdf).toContain('452,00')
  })
}
