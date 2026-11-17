import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './apiFixture'

test('recargar conserva el dashboard y la ruta de clientes; salir elimina la sesión', async ({
  page,
}) => {
  await mockApi(page)
  await signIn(page)
  await page.reload()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Hola, Ana.' })).toBeVisible()
  await page.getByRole('link', { name: 'Clientes', exact: true }).click()
  await page.reload()
  await expect(page).toHaveURL(/\/clientes$/)
  await expect(page.getByRole('button', { name: 'Agregar cliente', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible()
  expect(await page.evaluate(() => sessionStorage.getItem('easy-finanzas.session'))).toBeNull()
})

test('recargar vuelve a validar la cuenta y elimina una sesión rechazada', async ({ page }) => {
  const api = await mockApi(page)
  await signIn(page)
  api.expired = true
  await page.reload()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('status')).toContainText('Tu sesión terminó')
  expect(await page.evaluate(() => sessionStorage.getItem('easy-finanzas.session'))).toBeNull()
})

test('un fallo de conexión al recargar permite recuperar la sesión al reintentar', async ({
  page,
}) => {
  await mockApi(page)
  await signIn(page)
  await page.route('**/api/auth/refresh', (route) => route.abort('failed'))
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('No pudimos verificar tu sesión')
  await expect(page.getByRole('heading', { name: 'Hola, Ana.' })).toHaveCount(0)
  await page.unroute('**/api/auth/refresh')
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Hola, Ana.' })).toBeVisible()
})
