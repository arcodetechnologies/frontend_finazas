import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fechaHoyCostaRica } from '../../src/features/trabajos/types'

test('todos los módulos comparten modales accesibles y tablas amplias sin guardar al cancelar', async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const { accessToken } = (await (await login).json()) as { accessToken: string }
  const headers = { Authorization: `Bearer ${accessToken}` }
  const unique = crypto.randomUUID().slice(0, 8)
  const accountResponse = await page.request.post('/api/cuentas', {
    headers,
    data: { nombreCuenta: `Caja UI ${unique}`, montoInicial: 1000 },
  })
  expect(accountResponse.status()).toBe(201)
  const account = (await accountResponse.json()) as { id: string }
  const expenseName = `Gasto UI ${unique}`
  const expenseResponse = await page.request.post('/api/gastos', {
    headers,
    data: {
      operacionId: crypto.randomUUID(),
      fechaGasto: fechaHoyCostaRica(),
      montoGasto: 50,
      descripcion: expenseName,
      tipoGasto: 'Personal',
      cuentaId: account.id,
    },
  })
  expect(expenseResponse.status()).toBe(201)
  const writes: string[] = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/api/') && !path.startsWith('/api/auth/') && request.method() !== 'GET')
      writes.push(path)
  })
  const modules = [
    ['/abonos', 'Nuevo abono'],
    ['/cuentas', 'Nueva cuenta'],
    ['/gastos', 'Nuevo gasto'],
    ['/transferencias', 'Nueva transferencia'],
    ['/deudas', 'Nueva deuda'],
    ['/prestamos', 'Nuevo préstamo'],
    ['/tarjetas', 'Nuevo consumo'],
    ['/cotizaciones', 'Nueva cotización'],
    ['/usuarios', 'Nuevo usuario'],
  ] as const
  for (const [path, title] of modules) {
    await page.goto(path)
    const create = page.getByRole('button', { name: `+ ${title}`, exact: true })
    await expect(create).toBeVisible()
    const width = await page.locator('main').evaluate((main) => {
      const style = getComputedStyle(main)
      return main.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    })
    const directory = await page.locator('.gestion-directory').first().boundingBox()
    expect(directory?.width, path).toBeGreaterThanOrEqual(width - 2)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      path,
    ).toBe(true)
    await create.click()
    const modal = page.getByRole('dialog', { name: title, exact: true })
    await expect(modal).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    const input = modal.locator('input:not([type="hidden"]):not([type="checkbox"]), select').first()
    await expect(input).toBeVisible()
    const styled = await input.evaluate((element) => ({
      height: element.getBoundingClientRect().height,
      border: getComputedStyle(element).borderStyle,
    }))
    expect(styled.height, title).toBeGreaterThanOrEqual(44)
    expect(styled.border, title).toBe('solid')
    const audit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(audit.violations, title).toEqual([])
    const heading = modal.locator('.app-modal-heading')
    const before = await heading.boundingBox()
    await modal.locator('.app-modal-content').evaluate((element) => {
      element.scrollTop = element.scrollHeight
    })
    const after = await heading.boundingBox()
    expect(after?.y, title).toBe(before?.y)
    await modal.getByRole('button', { name: 'Cancelar', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(create).toBeFocused()
  }
  await page.goto('/gastos')
  await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(expenseName)
  const row = page.getByRole('row').filter({ hasText: expenseName })
  await expect(row).toBeVisible()
  await expect(row.getByRole('button', { name: /^Editar/ })).toHaveCSS(
    'background-color',
    'rgb(37, 99, 235)',
  )
  await row.getByRole('button', { name: /^Anular/ }).click()
  await expect(page.getByRole('dialog', { name: 'Anular gasto', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  expect(writes).toEqual([])
  await expect(row).toContainText('Activo')
})
