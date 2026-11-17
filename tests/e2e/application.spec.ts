import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mockApi, signIn } from './apiFixture'

test('login informa errores, entra al dashboard y cierra la sesión', async ({ page }) => {
  const api = await mockApi(page)
  await page.goto('/clientes')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('Correo electrónico', { exact: true }).fill('ana@example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page.getByRole('alert')).toContainText('El correo o la contraseña no son válidos.')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaCorrecta123')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page.getByRole('heading', { name: 'Hola, Ana.' })).toBeVisible()
  api.expired = true
  await page.getByRole('button', { name: 'Actualizar mi cuenta' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('status')).toContainText('Tu sesión terminó')
})

test('clientes permite registrar, editar, buscar y desactivar conservando sus datos', async ({
  page,
}) => {
  await mockApi(page)
  await signIn(page)
  await page.getByRole('link', { name: 'Clientes', exact: true }).click()
  await page.getByLabel(/Nombre completo o empresa/).fill('Cliente Prueba')
  await page.getByLabel(/^Teléfono/).fill('123')
  await page.getByRole('button', { name: 'Agregar cliente', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('8 dígitos')
  await page.getByLabel(/^Teléfono/).fill('8888-7777')
  await page.getByRole('button', { name: 'Agregar cliente', exact: true }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Cliente agregado correctamente.' }),
  ).toContainText('Cliente agregado correctamente.')
  await page.getByRole('button', { name: 'Editar cliente' }).click()
  await page.getByLabel(/Nombre completo o empresa/).fill('Cliente Editado')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByRole('heading', { name: 'Cliente Editado' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar clientes' }).fill('no existe')
  await expect(page.getByRole('heading', { name: 'No hay coincidencias' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar clientes' }).clear()
  await page.getByRole('button', { name: 'Desactivar cliente' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Cliente desactivado.' })).toContainText(
    'Cliente desactivado.',
  )
  await page.getByLabel('Filtrar por estado').selectOption('todos')
  await expect(page.getByRole('button', { name: 'Ver Cliente Editado' })).toBeVisible()
  await expect(page.locator('.cliente-detail-header')).toContainText('Inactivo')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('una cuenta User no tiene controles de desactivación', async ({ page }) => {
  const api = await mockApi(page, 'User')
  api.clients.push({
    id: 'cliente-1',
    nombreCompleto: 'Cliente Diario',
    telefono: '+50688887777',
    correo: null,
    direccion: null,
    notas: null,
    activo: true,
  })
  await signIn(page)
  await page.getByRole('link', { name: 'Clientes', exact: true }).click()
  await page.getByRole('button', { name: 'Ver Cliente Diario' }).click()
  await expect(page.getByRole('button', { name: 'Editar cliente' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Desactivar cliente' })).toHaveCount(0)
})

test('login, dashboard y clientes cumplen las comprobaciones automáticas de accesibilidad', async ({
  page,
}, testInfo) => {
  await mockApi(page)
  await page.goto('/login')
  const failures: unknown[] = []
  const audit = async () => {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    failures.push(
      ...results.violations.map((violation) => ({
        page: page.url(),
        id: violation.id,
        nodes: violation.nodes.map((node) => ({
          target: node.target,
          details: node.failureSummary,
        })),
      })),
    )
  }
  await audit()
  await signIn(page)
  await audit()
  await page.screenshot({ path: testInfo.outputPath('dashboard.png'), fullPage: true })
  await page.getByRole('link', { name: 'Clientes', exact: true }).click()
  await audit()
  expect(failures).toEqual([])
  await page.screenshot({ path: testInfo.outputPath('clientes.png'), fullPage: true })
})
