import { expect, test, type Page } from '@playwright/test'
import { mockApi, signIn } from './apiFixture'

async function navegar(page: Page, name: string) {
  await expect(page.locator('.dashboard-layout')).toBeVisible()
  const more = page.locator('.mobile-more')
  const mobile = await more.isVisible()
  if (mobile && (await more.getAttribute('open')) === null) await more.locator('summary').click()
  await page
    .locator(mobile ? '.mobile-navigation' : '.sidebar-nav')
    .getByRole('link', { name, exact: true })
    .click()
}

test('cada módulo descarga su código al abrirlo y conserva la navegación', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', (request) => {
    scripts.push(request.url())
  })
  await mockApi(page)
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Hola, Ana.' })).toBeVisible()
  expect(scripts.some((url) => /ClientesPage-.*\.js/.test(url))).toBe(false)
  expect(scripts.some((url) => /TrabajosPage-.*\.js/.test(url))).toBe(false)
  await navegar(page, 'Trabajos')
  await expect(page.getByRole('heading', { name: 'Trabajos', exact: true })).toBeVisible()
  await expect(page.getByLabel('Filtrar por tipo de servicio', { exact: true })).toBeVisible()
  await expect.poll(() => scripts.some((url) => /TrabajosPage-.*\.js/.test(url))).toBe(true)
  expect(scripts.some((url) => /ClientesPage-.*\.js/.test(url))).toBe(false)
  await navegar(page, 'Clientes')
  await expect(page.getByRole('heading', { name: 'Clientes', exact: true })).toBeVisible()
  await expect.poll(() => scripts.some((url) => /ClientesPage-.*\.js/.test(url))).toBe(true)
})

test('un error al descargar un módulo permite reintentar sin cerrar la sesión', async ({
  page,
}) => {
  await mockApi(page)
  await signIn(page)
  const failedChunk = /\/assets\/ClientesPage-[^/]+\.js$/
  await page.route(failedChunk, (route) => route.abort())
  await navegar(page, 'Clientes')
  await expect(
    page.getByRole('heading', { name: 'No pudimos cargar esta sección', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Revisa tu conexión')
  await page.unroute(failedChunk)
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click()
  await expect(page).toHaveURL(/\/clientes$/)
  await expect(page.getByRole('heading', { name: 'Clientes', exact: true })).toBeVisible()
})
