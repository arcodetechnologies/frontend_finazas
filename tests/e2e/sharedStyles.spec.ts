import { expect, test, type Locator } from '@playwright/test'
import { mockApi, signIn } from './apiFixture'

async function appearance(button: Locator) {
  return button.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      display: style.display,
      color: style.color,
      borderRadius: style.borderRadius,
      padding: style.padding,
      fontSize: style.fontSize,
    }
  })
}

test('cuentas tiene botones legibles al abrir directamente y conserva sus estilos tras visitar Clientes', async ({
  page,
}) => {
  const scripts: string[] = []
  page.on('request', (request) => scripts.push(request.url()))
  await mockApi(page)
  await signIn(page)
  await page.goto('/cuentas')
  const button = page.getByRole('button', { name: /Nueva cuenta/ })
  await expect(button).toBeVisible()
  expect(scripts.some((url) => /ClientesPage-.*\.js/.test(url))).toBe(false)
  expect(scripts.some((url) => /TrabajosPage-.*\.js/.test(url))).toBe(false)
  const before = await appearance(button)
  expect(['flex', 'inline-flex']).toContain(before.display)
  expect(before.color).toBe('rgb(255, 255, 255)')
  expect(parseFloat(before.borderRadius)).toBeGreaterThanOrEqual(8)
  await button.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  expect((await appearance(dialog.locator('button.button-primary').last())).color).toBe(
    'rgb(255, 255, 255)',
  )
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await page.locator('a[href="/clientes"]:visible').first().click()
  await expect(page.getByRole('heading', { name: 'Clientes', exact: true })).toBeVisible()
  await page.goBack()
  await expect(button).toBeVisible()
  expect(await appearance(button)).toEqual(before)
})
