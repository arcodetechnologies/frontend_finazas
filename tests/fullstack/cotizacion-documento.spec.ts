import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/features/trabajos/types'
import { referenciaCotizacion } from '../../src/features/cotizaciones/documentoCotizacion'

test('Cotizaciones presenta un documento PIS con servicios, horas agrupadas e IVA y descarga su PDF', async ({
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
  const name = `Cliente documento ${unique}`
  const customerResponse = await page.request.post('/api/clientes', {
    headers,
    data: { nombreCompleto: name, telefono: '88887777' },
  })
  expect(customerResponse.status()).toBe(201)
  const { id: clienteId } = (await customerResponse.json()) as { id: string }
  const quoteResponse = await page.request.post('/api/cotizaciones', {
    headers,
    data: {
      operacionId: crypto.randomUUID(),
      clienteId,
      fecha: fechaHoyCostaRica(),
      validezDias: 15,
      porcentajeIva: 13,
      notasInternas: `PRIVADA-${unique}`,
      terminosCondiciones: 'Ejecución según disponibilidad.',
      items: [
        {
          equipo: 'BackHoe',
          descripcion: 'Excavación del terreno.',
          cantidadHoras: 2.3,
          tarifaPorHora: 20000,
        },
        {
          equipo: 'BackHoe',
          descripcion: 'Nivelación del terreno.',
          cantidadHoras: 1.45,
          tarifaPorHora: 20000,
        },
        {
          equipo: 'Vagoneta',
          descripcion: 'Transporte de materiales.',
          cantidadHoras: 3.15,
          tarifaPorHora: 15000,
        },
      ],
    },
  })
  expect(quoteResponse.status()).toBe(201)
  const quote = (await quoteResponse.json()) as { id: string; fecha: string }
  await expect(page).toHaveURL(/\/dashboard$/)
  const more = page.locator('.mobile-more')
  if (await more.isVisible()) await more.locator('summary').click()
  await page.getByRole('link', { name: 'Cotizaciones', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Cotizaciones', exact: true })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(name)
  await page
    .getByRole('button', { name: `Ver detalle del registro ${quote.id}`, exact: true })
    .click()
  const documentPreview = page.getByRole('article', { name: 'Documento de cotización PIS' })
  const image = documentPreview.getByRole('img', { name: 'PIS Movimientos de tierra' })
  await expect(image).toBeVisible()
  expect(
    await image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth === 500),
  ).toBe(true)
  await expect(documentPreview.getByRole('row')).toHaveCount(4)
  await expect(documentPreview).toContainText('4 h 15 min')
  await expect(documentPreview).toContainText('7 h 30 min')
  await expect(documentPreview).toContainText('IVA (13%)')
  await expect(documentPreview).toContainText('₡151.137,50')
  await expect(documentPreview).not.toContainText(`PRIVADA-${unique}`)
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([])
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar cotización PDF', exact: true }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe(`${referenciaCotizacion(quote)}-PIS.pdf`)
  await download.saveAs(testInfo.outputPath('cotizacion-pis.pdf'))
  const pdf = await readFile(testInfo.outputPath('cotizacion-pis.pdf'))
  expect(pdf.subarray(0, 8).toString()).toBe('%PDF-1.4')
  expect(pdf.toString('ascii')).toContain('/Subtype /Image /Width 500 /Height 500')
  expect(pdf.toString('ascii')).toContain('7 h 30 min')
  expect(pdf.toString('ascii')).not.toContain(`PRIVADA-${unique}`)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
