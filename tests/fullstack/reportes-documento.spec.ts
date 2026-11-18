import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/features/trabajos/types'

test('Reportes descarga el documento PIS con todos los trabajos filtrados, horas, viajes e IVA', async ({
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
  const customer = await page.request.post('/api/clientes', {
    headers,
    data: { nombreCompleto: `Reporte PIS ${unique}`, telefono: '88887777' },
  })
  expect(customer.status()).toBe(201)
  const { id: clienteId } = (await customer.json()) as { id: string }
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
      },
    })
    expect(response.status(), await response.text()).toBe(201)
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
      descripcion: `Transporte ${unique}.`,
    },
  })
  expect(trips.status(), await trips.text()).toBe(201)
  await page.goto('/reportes')
  const presentation = page.getByRole('region', { name: 'Reporte de trabajos PIS' })
  await expect(presentation.getByRole('img', { name: 'PIS Movimientos de tierra' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar trabajo', exact: true }).fill(unique)
  await expect(
    page
      .locator('.stat-card')
      .filter({ has: page.getByRole('heading', { name: 'Total general', exact: true }) }),
  ).toContainText('₡10.102,00')
  await expect(page.getByText('Total de viajes: 2', { exact: true })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'IVA', exact: true })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Abonado', exact: true })).toHaveCount(0)
  await expect(
    page.getByRole('columnheader', { name: 'Horas / viajes', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Abonado del período', exact: true })).toHaveCount(
    0,
  )
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar reporte PDF', exact: true }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('Reporte-de-trabajos-PIS.pdf')
  const path = testInfo.outputPath('reporte-pis.pdf')
  await download.saveAs(path)
  const bytes = await readFile(path)
  const pdf = bytes.toString('ascii')
  expect(pdf.startsWith('%PDF-1.4')).toBe(true)
  expect(pdf).toContain('/Subtype /Image /Width 500 /Height 500')
  for (let i = 1; i <= 12; i++) expect(pdf).toContain(`REP-${unique.toUpperCase()}-${i}`)
  expect(pdf).toContain(`REP-${unique.toUpperCase()}-VIAJE`)
  expect(pdf).toContain('9 h 00 min')
  expect(pdf).toContain('2 viajes')
  expect(pdf).toContain('10.102,00')
  expect(pdf).toContain('702,00')
  expect(pdf).toContain('TOTAL GENERAL')
  expect(pdf).not.toContain('DETALLE DE SERVICIOS')
  expect(pdf).not.toContain('TOTAL DEL SERVICIO')
  await expect(page.getByRole('columnheader', { name: 'Descripción', exact: true })).toBeVisible()
  expect(pdf).not.toContain('ABONADO')
  expect(pdf).not.toContain('PENDIENTE')
  expect(pdf).not.toContain('vigentes')
  expect(pdf).not.toContain('anulados')
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
})
