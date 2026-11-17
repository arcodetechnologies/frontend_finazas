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

test('trabajos registra pago inmediato, edita la descripción y anula un pendiente', async ({
  page,
}) => {
  const api = await mockApi(page)
  api.clients.push({
    id: 'cliente-trabajo',
    nombreCompleto: 'Constructora Vega',
    telefono: '+50688887777',
    correo: null,
    direccion: null,
    notas: null,
    activo: true,
  })
  api.accounts.push({
    id: 'cuenta-caja',
    nombreCuenta: 'Caja principal',
    saldoActual: 0,
    activa: true,
  })
  await signIn(page)
  await page.getByRole('link', { name: 'Trabajos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Trabajos', exact: true })).toBeVisible()

  await page.getByRole('button', { name: /Nuevo trabajo/ }).click()
  await expect(page.getByLabel(/Código del trabajo/)).toHaveValue('TRB-0001')
  await page.getByLabel(/Cliente/).selectOption('cliente-trabajo')
  await page.getByLabel('Horas completas').fill('2')
  await page.getByLabel('Minutos').fill('30')
  await page.getByLabel(/Tarifa por hora/).fill('1000')
  await page.getByRole('checkbox', { name: /Registrar pago inmediato/ }).check()
  await page.getByLabel(/Cuenta que recibe el pago/).selectOption('cuenta-caja')
  await page.getByRole('button', { name: 'Registrar trabajo' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Trabajo registrado correctamente.' }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'TRB-0001' })).toBeVisible()
  expect(api.accounts[0].saldoActual).toBe(2500)

  await page.getByRole('button', { name: 'Editar trabajo' }).click()
  await expect(page.getByLabel(/Código del trabajo/)).toBeDisabled()
  await page.getByLabel(/Descripción/).fill('Pago recibido en caja')
  await page.getByRole('button', { name: 'Guardar descripción' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Los datos del trabajo se actualizaron.' }),
  ).toBeVisible()
  await expect(page.getByText('Pago recibido en caja')).toBeVisible()

  await page.getByRole('button', { name: /Nuevo trabajo/ }).click()
  await expect(page.getByLabel(/Código del trabajo/)).toHaveValue('TRB-0002')
  await page.getByLabel(/Cliente/).selectOption('cliente-trabajo')
  await page.getByLabel('Horas completas').fill('1')
  await page.getByLabel(/Tarifa por hora/).fill('500')
  await page.getByRole('button', { name: 'Registrar trabajo' }).click()
  await expect(page.getByRole('heading', { name: 'TRB-0002' })).toBeVisible()

  await page.getByRole('button', { name: 'Anular trabajo' }).click()
  await page.getByLabel(/Motivo de la anulación/).fill('Registro duplicado')
  await page.getByRole('button', { name: 'Confirmar anulación' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'quedó anulado y conserva todo su historial' }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: /Anulado el/ })).toBeVisible()
  await expect(page.getByText('Registro duplicado')).toBeVisible()

  await page.getByRole('searchbox', { name: 'Buscar trabajos' }).fill('TRB-0001')
  await expect(page.getByRole('button', { name: 'Ver TRB-0001 Constructora Vega' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ver TRB-0002 Constructora Vega' })).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar trabajos' }).clear()
  await page.getByLabel('Filtrar por estado del trabajo').selectOption('Anulado')
  await expect(page.getByRole('button', { name: 'Ver TRB-0002 Constructora Vega' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ver TRB-0001 Constructora Vega' })).toHaveCount(0)
})

test('login, dashboard, clientes y trabajos cumplen las comprobaciones automáticas de accesibilidad', async ({
  page,
}, testInfo) => {
  const api = await mockApi(page)
  api.clients.push({
    id: 'cliente-accesible',
    nombreCompleto: 'Cliente Accesible',
    telefono: '+50688887777',
    correo: null,
    direccion: null,
    notas: null,
    activo: true,
  })
  api.accounts.push({
    id: 'cuenta-accesible',
    nombreCuenta: 'Caja accesible',
    saldoActual: 0,
    activa: true,
  })
  api.works.push({
    id: 'trabajo-accesible',
    codigoTrabajo: 'TRB-0001',
    clienteId: 'cliente-accesible',
    nombreCliente: 'Cliente Accesible',
    cuentaId: null,
    nombreCuenta: null,
    tipoServicio: 'BackHoe',
    fechaTrabajo: '2026-11-16',
    cantidadHoras: 2.3,
    tarifaPorHora: 1000,
    subtotal: 2500,
    porcentajeIva: 13,
    montoTotal: 2825,
    montoAbonado: 0,
    saldoPendiente: 2825,
    descripcion: 'Trabajo de accesibilidad',
    pagadoInmediato: false,
    estado: 'Pendiente',
    fechaCreacion: '2026-11-16T12:00:00Z',
    fechaActualizacion: '2026-11-16T12:00:00Z',
    fechaAnulacion: null,
    motivoAnulacion: null,
  })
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
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: testInfo.outputPath('dashboard.png'), fullPage: true })
  await page.getByRole('link', { name: 'Clientes', exact: true }).click()
  await audit()
  expect(failures).toEqual([])
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: testInfo.outputPath('clientes.png'), fullPage: true })
  await page.getByRole('link', { name: 'Trabajos', exact: true }).click()
  await audit()
  await page.getByRole('button', { name: 'Ver TRB-0001 Cliente Accesible' }).click()
  await audit()
  await page.getByRole('button', { name: 'Editar trabajo' }).click()
  await audit()
  expect(failures).toEqual([])
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: testInfo.outputPath('trabajos.png'), fullPage: true })
})
