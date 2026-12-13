import { expect, test } from '@playwright/test'

test('login, cookie HttpOnly, recarga, clientes persistidos y revocación funcionan con la API real', async ({
  page,
  context,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().includes('Content Security Policy'))
      errors.push(message.text())
  })
  await page.goto('/login')
  await page.getByLabel('Correo electrónico', { exact: true }).fill('admin@e2e.example.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegrada123!')
  const loginResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/auth/login'),
  )
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  const response = await loginResponse
  expect(response.status()).toBe(200)
  const { accessToken } = (await response.json()) as { accessToken: string }
  await expect(page.getByRole('heading', { name: 'Hola, Admin.' })).toBeVisible()
  const cookie = (await context.cookies()).find((item) => item.name === 'ef.refresh')
  expect(cookie?.httpOnly).toBe(true)
  expect(cookie?.sameSite).toBe('Strict')
  expect(await page.evaluate(() => document.cookie)).not.toContain('ef.refresh')
  const stored = await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }))
  expect(stored).not.toContain(accessToken)
  expect(stored).not.toContain('PruebaIntegrada123!')
  await page.reload()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Hola, Admin.' })).toBeVisible()

  const clientName = `Cliente integrado ${crypto.randomUUID().slice(0, 8)}`
  await page.getByRole('link', { name: 'Clientes', exact: true }).click()
  await page.getByRole('button', { name: '+ Nuevo cliente', exact: true }).click()
  await page.getByLabel(/Nombre completo o empresa/).fill(clientName)
  await page.getByLabel(/^Teléfono/).fill('88887777')
  const createResponse = page.waitForResponse(
    (item) => item.url().endsWith('/api/clientes') && item.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Agregar cliente', exact: true }).click()
  expect((await createResponse).status()).toBe(201)
  await page.reload()
  await expect(page).toHaveURL(/\/clientes$/)
  await page.getByRole('button', { name: `Ver ${clientName}`, exact: true }).click()
  await expect(page.getByRole('heading', { name: clientName, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Editar cliente', exact: true }).click()
  await page.getByLabel(/Nombre completo o empresa/).fill(`${clientName} editado`)
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  await expect(
    page.getByRole('button', { name: `Ver ${clientName} editado`, exact: true }),
  ).toBeVisible()

  await page.getByRole('link', { name: 'Trabajos', exact: true }).click()
  await page.getByRole('button', { name: /Nuevo trabajo/ }).click()
  await expect(page.getByLabel(/Código del trabajo/)).toHaveValue(/^TRB-\d{4}$/)
  const workCode = await page.getByLabel(/Código del trabajo/).inputValue()
  await page.getByLabel('Buscar cliente por nombre, teléfono o correo').fill(clientName)
  await expect(page.getByLabel(/^Cliente/)).toBeEnabled()
  await page.getByLabel(/^Cliente/).selectOption({ label: `${clientName} editado` })
  await page.getByLabel('Horas completas').fill('2')
  await page.getByLabel('Minutos', { exact: true }).fill('30')
  await page.getByLabel(/Tarifa por hora/).fill('1000')
  await page.getByLabel(/IVA/).fill('13')
  await page.getByRole('checkbox', { name: /Registrar pago inmediato/ }).check()
  await page.getByRole('button', { name: '+ Crear una cuenta' }).click()
  const accountName = `Caja ${clientName}`
  await page.getByLabel('Nombre de la nueva cuenta').fill(accountName)
  await page.getByRole('button', { name: 'Guardar cuenta', exact: true }).click()
  await expect(page.getByLabel(/Cuenta que recibe el pago/)).not.toHaveValue('')
  await page.getByLabel(/Descripción/).fill('Servicio integrado')
  const createWorkResponse = page.waitForResponse(
    (item) => item.url().endsWith('/api/trabajos') && item.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Registrar trabajo', exact: true }).click()
  expect((await createWorkResponse).status()).toBe(201)
  await expect(
    page.getByRole('status').filter({ hasText: 'Trabajo registrado correctamente.' }),
  ).toBeVisible()
  // Los trabajos pagados quedan después de pendientes/parciales; localiza
  // este trabajo por código para no depender de la página visible.
  await page.getByLabel('Buscar trabajos', { exact: true }).fill(workCode)
  await page
    .getByRole('button', { name: `Ver ${workCode} ${clientName} editado`, exact: true })
    .click()
  await expect(page.getByRole('heading', { name: workCode, exact: true })).toBeVisible()
  await expect(page.getByText('Servicio integrado', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()

  const workList = await page.request.get(`/api/trabajos?Search=${workCode}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  expect(workList.status()).toBe(200)
  const works = (await workList.json()) as {
    items: {
      codigoTrabajo: string
      nombreCliente: string
      montoTotal: number
      montoAbonado: number
      estado: string
    }[]
  }
  expect(works.items).toHaveLength(1)
  expect(works.items[0]).toMatchObject({
    codigoTrabajo: workCode,
    nombreCliente: `${clientName} editado`,
    montoTotal: 2825,
    montoAbonado: 2825,
    estado: 'Pagado',
  })
  const accountList = await page.request.get('/api/cuentas', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  expect(accountList.status()).toBe(200)
  const accounts = (await accountList.json()) as { nombreCuenta: string; saldoActual: number }[]
  expect(accounts).toContainEqual(
    expect.objectContaining({ nombreCuenta: accountName, saldoActual: 2825 }),
  )

  await page.reload()
  await page.getByLabel('Buscar trabajos', { exact: true }).fill(workCode)
  await expect(
    page.getByRole('button', { name: `Ver ${workCode} ${clientName} editado`, exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: `Ver ${workCode} ${clientName} editado`, exact: true })
    .click()
  await expect(page.getByRole('heading', { name: workCode, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await page.getByRole('link', { name: 'Clientes', exact: true }).click()
  await page
    .getByRole('button', { name: `Desactivar a ${clientName} editado`, exact: true })
    .click()
  await page.getByRole('button', { name: 'Sí, desactivar cliente', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Cliente desactivado.' })).toBeVisible()
  await page.getByLabel('Filtrar por estado').selectOption('todos')
  await expect(
    page.getByRole('button', { name: `Ver ${clientName} editado`, exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  const revoked = await page.request.get('/api/auth/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  expect(revoked.status()).toBe(401)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Inicia sesión', exact: true })).toBeVisible()
  expect((await context.cookies()).find((item) => item.name === 'ef.refresh')).toBeUndefined()
  expect(errors).toEqual([])
})
