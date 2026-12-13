import { expect, test } from '@playwright/test'

test('User solo muestra Inicio y redirige cualquier módulo administrativo', async ({ page }) => {
  const manifest = await page.request.get('/manifest.webmanifest')
  expect(manifest.status()).toBe(200)
  expect(manifest.headers()['content-type']).toContain('application/manifest+json')
  expect((await manifest.json()).start_url).toBe('/dashboard')
  const serviceWorker = await page.request.get('/sw.js')
  expect(serviceWorker.status()).toBe(200)
  expect(serviceWorker.headers()['content-type']).toContain('application/javascript')

  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('user@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('ConsultaIntegrada123!')
  const login = page.waitForResponse((response) => response.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  expect((await login).status()).toBe(200)

  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Hola, Usuario.' })).toBeVisible()
  await expect(page.locator('.sidebar-nav a')).toHaveCount(1)
  await expect(page.locator('.sidebar-nav a')).toHaveAttribute('href', '/dashboard')
  await expect(page.locator('.mobile-navigation > a')).toHaveCount(1)
  await expect(page.locator('.mobile-navigation > a')).toHaveAttribute('href', '/dashboard')
  await expect(page.getByRole('link', { name: 'Clientes', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Usuarios y roles', exact: true })).toHaveCount(0)
  await expect(page.locator('.mobile-more')).toHaveCount(0)

  await page.goto('/trabajos')
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Hola, Usuario.' })).toBeVisible()
})
