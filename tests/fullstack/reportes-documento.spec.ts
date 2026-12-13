import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/shared/format/fechas'

test('Reportes descarga el documento PIS con todos los trabajos filtrados, horas, viajes e IVA', async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === 'desktop') await page.setViewportSize({ width: 1920, height: 1080 })
  const browserErrors: string[] = []
  page.on('pageerror', (error) => browserErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().includes('Content Security Policy'))
      browserErrors.push(message.text())
  })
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
    data: { nombreCompleto: `Reporte PIS ${unique}`, telefono: '88887777' },
  })
  expect(customer.status()).toBe(201)
  const { id: clienteId } = (await customer.json()) as { id: string }
  const account = await page.request.post('/api/cuentas', {
    headers,
    data: { nombreCuenta: `Caja reporte ${unique}` },
  })
  expect(account.status()).toBe(201)
  const { id: cuentaId } = (await account.json()) as { id: string }
  for (let i = 1; i <= 12; i++) {
    const response = await page.request.post('/api/trabajos', {
      headers,
      data: {
        codigoTrabajo: `REP-${unique}-${i}`,
        clienteId,
        tipoServicio: 'BackHoe',
        fechaTrabajo: fechaHoyCostaRica(),
        cantidadHoras: 0.45,
        tarifaPorHora: 600,
        porcentajeIva: 13,
        descripcion: `Nivelación del terreno ${unique}. Servicio ${i}.`,
        pagadoInmediato: i === 12,
        cuentaId: i === 12 ? cuentaId : null,
      },
    })
    expect(response.status(), await response.text()).toBe(201)
    if (i === 1) {
      const { id: trabajoId } = (await response.json()) as { id: string }
      const payment = await page.request.post('/api/abonos', {
        headers,
        data: {
          operacionId: crypto.randomUUID(),
          clienteId,
          trabajoId,
          cuentaId,
          fechaAbono: fechaHoyCostaRica(),
          montoAbono: 100,
        },
      })
      expect(payment.status(), await payment.text()).toBe(201)
    }
  }
  const trips = await page.request.post('/api/trabajos', {
    headers,
    data: {
      codigoTrabajo: `REP-${unique}-VIAJE`,
      clienteId,
      tipoServicio: 'Vagoneta',
      fechaTrabajo: fechaHoyCostaRica(),
      cantidadHoras: 0,
      tarifaPorHora: 0,
      porcentajeIva: 0,
      modalidadCobro: 'Viaje',
      cantidadViajes: 2,
      tarifaPorViaje: 2000,
      materiales: [{ nombre: `Lastre ${unique}`, cantidad: 3, precioUnitario: 500 }],
      descripcion: `Transporte ${unique}.`,
    },
  })
  expect(trips.status(), await trips.text()).toBe(201)
  const hourlyTruck = await page.request.post('/api/trabajos', {
    headers,
    data: {
      codigoTrabajo: `REP-${unique}-HORA`,
      clienteId,
      tipoServicio: 'Vagoneta',
      fechaTrabajo: fechaHoyCostaRica(),
      cantidadHoras: 1.35,
      tarifaPorHora: 1200,
      porcentajeIva: 0,
      descripcion: `Vagoneta por hora ${unique}.`,
    },
  })
  expect(hourlyTruck.status(), await hourlyTruck.text()).toBe(201)
  await page.goto('/reportes')
  const presentation = page.getByRole('region', { name: 'Reporte de trabajos PIS' })
  await expect(presentation.getByRole('img', { name: 'PIS Movimientos de tierra' })).toBeVisible()
  await expect(presentation.getByRole('heading', { name: 'Reporte de Trabajo' })).toBeVisible()
  const stateFilter = page.getByRole('combobox', { name: 'Estado', exact: true })
  await expect(stateFilter.getByRole('option')).toHaveText([
    'Todos los estados',
    'Pendiente',
    'Pagado',
  ])
  await page.getByRole('searchbox', { name: 'Buscar trabajo', exact: true }).fill(unique)
  const total = page
    .locator('.stat-card')
    .filter({ has: page.getByRole('heading', { name: /^Total (general|por Pagar)$/ }) })
  await expect(total).toContainText('₡13.502,00')
  const untaxedRow = page.getByRole('row').filter({
    has: page.getByText(`REP-${unique.toUpperCase()}-VIAJE`, { exact: true }),
  })
  await expect(
    page.getByRole('columnheader', { name: 'Precio por viaje', exact: true }),
  ).toBeVisible()
  await expect(untaxedRow.getByRole('cell').nth(3)).toBeEmpty()
  await expect(untaxedRow.getByRole('cell').nth(4)).toHaveText('₡2.000,00')
  await expect(untaxedRow.getByRole('cell').nth(5)).toHaveText('₡4.000,00')
  await expect(untaxedRow.getByRole('cell').nth(6)).toBeEmpty()
  const materialRow = page
    .getByRole('row')
    .filter({ has: page.getByText(`Lastre ${unique}`, { exact: true }) })
  await expect(materialRow.getByRole('cell').nth(3)).toHaveText('₡500,00 / unidad')
  await expect(materialRow.getByRole('cell').nth(4)).toBeEmpty()
  await expect(materialRow.getByRole('cell').nth(5)).toHaveText('₡1.500,00')
  const backhoeHours = page
    .locator('.gestion-summary')
    .filter({ has: page.getByRole('heading', { name: 'Total de horas de BackHoe', exact: true }) })
  const truckHours = page
    .locator('.gestion-summary')
    .filter({ has: page.getByRole('heading', { name: 'Total de horas de Vagoneta', exact: true }) })
  const tripCount = page
    .locator('.gestion-summary')
    .filter({ has: page.getByRole('heading', { name: 'Total de viajes', exact: true }) })
  await expect(backhoeHours.locator('strong')).toHaveText('09:00')
  await expect(truckHours.locator('strong')).toHaveText('01:35')
  await expect(tripCount.locator('strong')).toHaveText('2')
  await stateFilter.selectOption('Pendiente')
  // Total por Pagar sin IVA: subtotal pendiente menos el abono aplicado.
  await expect(total).toContainText('₡12.250,00')
  await expect(
    page
      .locator('.stat-card')
      .filter({ has: page.getByRole('heading', { name: 'Importe de los trabajos', exact: true }) }),
  ).toContainText('₡12.993,50')
  await expect(
    page
      .locator('.stat-card')
      .filter({ has: page.getByRole('heading', { name: 'Abonado', exact: true }) }),
  ).toContainText('₡100,00')
  await expect(backhoeHours.locator('strong')).toHaveText('08:15')
  await expect(truckHours.locator('strong')).toHaveText('01:35')
  await expect(tripCount.locator('strong')).toHaveText('2')
  await expect(page.getByRole('columnheader', { name: 'Abonado', exact: true })).toBeVisible()
  await expect(
    page.getByRole('columnheader', { name: 'Saldo por cobrar', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('columnheader', { name: 'Horas / viajes', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Abonado del período', exact: true })).toHaveCount(
    0,
  )
  let downloads = 0
  page.on('download', () => {
    downloads++
  })
  const previewResponse = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/reportes/trabajos.pdf',
  )
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click()
  const previewRequest = await previewResponse
  expect(previewRequest.status()).toBe(200)
  expect(new URL(previewRequest.url()).searchParams.get('soloConSaldo')).toBe('true')
  expect(new URL(previewRequest.url()).searchParams.get('search')).toBe(unique)
  const preview = page.getByRole('dialog', { name: 'Vista previa del reporte PDF', exact: true })
  await expect(preview.getByRole('region', { name: 'Texto de la página del PDF' })).toContainText(
    'Reporte de Trabajo',
  )
  await preview.screenshot({ path: testInfo.outputPath('vista-previa-ancho-completo.png') })
  const canvas = preview.getByRole('img', { name: 'Página 1 del reporte PDF', exact: true })
  const painted = await canvas.evaluate((element) => {
    const surface = element as HTMLCanvasElement
    const context = surface.getContext('2d')!
    const pixels = context.getImageData(0, 0, surface.width, surface.height).data
    let dark = 0
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i + 3] && pixels[i] < 150 && pixels[i + 1] < 150) dark++
    return dark
  })
  expect(painted).toBeGreaterThan(100)
  const renderedPages = [
    await preview.getByRole('region', { name: 'Texto de la página del PDF' }).innerText(),
  ]
  const nextPdf = preview.getByRole('button', { name: 'Página siguiente del PDF', exact: true })
  for (let i = 0; i < 10 && (await nextPdf.isEnabled()); i++) {
    await nextPdf.click()
    await expect(preview.locator('.pdf-preview-page')).toHaveAttribute('aria-busy', 'false')
    renderedPages.push(
      await preview.getByRole('region', { name: 'Texto de la página del PDF' }).innerText(),
    )
  }
  // Los códigos largos pueden ocupar varias líneas sin perder ningún carácter.
  const printedText = renderedPages.join('\n').replace(/\s+/g, '')
  for (let i = 1; i <= 11; i++) expect(printedText).toContain(`REP-${unique.toUpperCase()}-${i}`)
  expect(printedText).not.toContain(`REP-${unique.toUpperCase()}-12`)
  expect(printedText).toContain(`REP-${unique.toUpperCase()}-VIAJE`)
  expect(printedText).toContain(`REP-${unique.toUpperCase()}-HORA`)
  await expect(preview.getByRole('region', { name: 'Texto de la página del PDF' })).toContainText(
    '12.250,00',
  )
  await expect(preview.getByRole('region', { name: 'Texto de la página del PDF' })).toContainText(
    'Total por Pagar',
  )
  const summaryText = preview.getByRole('region', { name: 'Texto de la página del PDF' })
  await expect(summaryText).toContainText(/Total de horas de BackHoe\s+8 h 15 min\s+₡\s*4\.950,00/)
  await expect(summaryText).toContainText(/Total de horas de Vagoneta\s+1 h 35 min\s+₡\s*1\.900,00/)
  await expect(summaryText).toContainText(/Total de viajes\s+2\s+₡\s*4\.000,00/)
  await preview.getByRole('button', { name: 'Aumentar zoom del PDF', exact: true }).click()
  await expect(preview.getByText('125%', { exact: true })).toBeVisible()
  await expect(preview.locator('.pdf-preview-page')).toHaveAttribute('aria-busy', 'false')
  expect(downloads).toBe(0)
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  await preview.screenshot({ path: testInfo.outputPath('vista-previa-pdf.png') })
  const reduceZoom = preview.getByRole('button', { name: 'Reducir zoom del PDF', exact: true })
  await reduceZoom.click()
  await reduceZoom.click()
  await expect(preview.getByText('75%', { exact: true })).toBeVisible()
  await expect(preview.locator('.pdf-preview-page')).toHaveAttribute('aria-busy', 'false')
  await preview.getByRole('button', { name: 'Ajustar al ancho', exact: true }).click()
  await expect(preview.getByText('100%', { exact: true })).toBeVisible()
  await expect(preview.locator('.pdf-preview-page')).toHaveAttribute('aria-busy', 'false')
  await page.keyboard.press('Escape')
  await expect(preview).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Visualizar', exact: true })).toBeFocused()
  const downloadResponse = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/reportes/trabajos.pdf',
  )
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar reporte PDF', exact: true }).click()
  const download = await downloading
  expect(new URL((await downloadResponse).url()).search).toBe(new URL(previewRequest.url()).search)
  expect(download.suggestedFilename()).toBe('Reporte-de-trabajos-PIS.pdf')
  const path = testInfo.outputPath('reporte-pis.pdf')
  await download.saveAs(path)
  const bytes = await readFile(path)
  const pdf = bytes.toString('ascii')
  expect(pdf.startsWith('%PDF-1.4')).toBe(true)
  expect(pdf).toContain('Reporte de Trabajo')
  expect(pdf).not.toContain('DOCUMENTO DE COBRO')
  expect(pdf).toContain('/Subtype /Image /Width 500 /Height 500')
  expect(pdf).toContain('8 h 15 min')
  expect(pdf).toContain('1 h 35 min')
  expect(pdf).toContain('Total de horas de BackHoe')
  expect(pdf).toContain('Total de horas de Vagoneta')
  expect(pdf).toContain('Total de viajes')
  expect(pdf).toContain('4.950,00')
  expect(pdf).toContain('Precio por viaje')
  expect(pdf).toContain('2.000,00')
  expect(pdf).toContain('500,00')
  expect(pdf).toContain('Lastre')
  expect(pdf).toContain('2 viajes')
  expect(pdf).toContain('12.993,50')
  expect(pdf).toContain('12.250,00')
  expect(pdf).toContain('350,00')
  expect(pdf).toContain('643,50')
  expect(pdf).toContain('Total por Pagar')
  expect(pdf).toContain('(Total del trabajo)')
  expect(pdf).toContain('Abonos aplicados')
  expect(pdf).not.toContain('DETALLE DE SERVICIOS')
  expect(pdf).not.toContain('TOTAL DEL SERVICIO')
  await expect(page.getByRole('columnheader', { name: 'Descripción', exact: true })).toBeVisible()
  expect(pdf).not.toContain('vigentes')
  expect(pdf).not.toContain('anulados')
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Página siguiente', exact: true }).click()
  const partialRow = page
    .getByRole('row')
    .filter({ has: page.getByText(`REP-${unique.toUpperCase()}-1`, { exact: true }) })
  await expect(partialRow).toContainText('₡350,00')
  await expect(total).toContainText('₡12.250,00')
  await expect(backhoeHours.locator('strong')).toHaveText('08:15')
  await expect(truckHours.locator('strong')).toHaveText('01:35')
  await stateFilter.selectOption('Pagado')
  await expect(total).toContainText('₡508,50')
  await expect(
    page.getByRole('cell', { name: new RegExp(`REP-${unique.toUpperCase()}-12\\b`) }),
  ).toBeVisible()
  await stateFilter.selectOption('')
  await expect(total).toContainText('₡13.502,00')
  await page.getByRole('combobox', { name: 'Servicio', exact: true }).selectOption('Vagoneta')
  await expect(total).toContainText('₡7.400,00')
  await expect(backhoeHours.locator('strong')).toHaveText('00:00')
  await expect(truckHours.locator('strong')).toHaveText('01:35')
  await expect(tripCount.locator('strong')).toHaveText('2')
  await expect(page.getByRole('columnheader', { name: 'IVA', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'IVA', exact: true })).toHaveCount(0)
  const beforePreview = downloads
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click()
  const filteredPreview = page.getByRole('dialog', {
    name: 'Vista previa del reporte PDF',
    exact: true,
  })
  await expect(
    filteredPreview.getByRole('region', { name: 'Texto de la página del PDF' }),
  ).toContainText('7.400,00')
  await expect(
    filteredPreview.getByRole('region', { name: 'Texto de la página del PDF' }),
  ).not.toContainText('IVA')
  expect(downloads).toBe(beforePreview)
  await filteredPreview.getByRole('button', { name: 'Cerrar vista previa', exact: true }).click()
  const untaxedDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar reporte PDF', exact: true }).click()
  const untaxedPath = testInfo.outputPath('reporte-sin-iva.pdf')
  await (await untaxedDownload).saveAs(untaxedPath)
  expect((await readFile(untaxedPath)).toString('ascii')).not.toContain('(IVA')
  expect(browserErrors).toEqual([])
})
