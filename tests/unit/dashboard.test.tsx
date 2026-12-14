import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { DashboardPage } from '../../src/pages/DashboardPage'
import {
  obtenerResumen,
  type ResumenFinanciero,
} from '../../src/features/estadisticas/api/estadisticasApi'

const session = vi.hoisted(() => ({ rol: 'Admin' }))

vi.mock('../../src/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({
    session: {
      accessToken: 'token',
      user: { rol: session.rol, nombreCompleto: 'Ana Pérez' },
    },
  }),
}))
vi.mock('../../src/features/estadisticas/api/estadisticasApi', () => ({
  obtenerResumen: vi.fn(),
}))
vi.mock('../../src/features/estadisticas/components/ClientesConSaldo', () => ({
  ClientesConSaldo: () => null,
}))

const summary: ResumenFinanciero = {
  saldoEfectivo: 1000,
  saldoBcr: 2000,
  saldoBac: 3000,
  saldoMutual: 4000,
  totalCuentas: 10000,
  totalFacturado: 12300,
  totalFacturadoSinIva: 10000,
  saldoPendienteTarjetaMutual: 2500,
  prestamosPorCobrar: 0,
  porCobrarTotal: 2300,
  saldoDisponible: 10000,
  porCobrar: 2300,
  ingresosNetosMes: 0,
  gastosMes: 0,
  periodoDesde: '2026-12-01',
  periodoHasta: '2026-12-31',
  deudasPorPagar: 0,
  pagosDeudasMes: 0,
  actualizadoEn: '2026-12-05T18:00:00Z',
  ivaPorPagar: 2300,
  loQueTengoSinIva: 7700,
  ivaResetAt: null,
}

beforeEach(() => {
  session.rol = 'Admin'
  vi.mocked(obtenerResumen).mockResolvedValue(summary)
})

function valores(cards: HTMLElement[]): string[] {
  return cards.map((card) => card.querySelector('.stat-value')?.textContent ?? '')
}

async function cuentasDelUser(overrides: Partial<ResumenFinanciero>) {
  session.rol = 'User'
  vi.mocked(obtenerResumen).mockResolvedValue({ ...summary, ...overrides })
  const { region } = await renderDashboard()
  const bloque = region.querySelectorAll('.dashboard-totals')[1] as HTMLElement
  return valores(within(bloque).getAllByRole('article'))
}

async function renderDashboard() {
  const view = render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  )
  const region = screen.getByRole('region', { name: 'Resumen financiero' })
  await waitFor(() => expect(region).toHaveAttribute('aria-busy', 'false'))
  return { ...view, region }
}

it('el administrador ve los saldos por cuenta con sus colores y el total al final', async () => {
  const { container } = await renderDashboard()
  const accounts = container.querySelector('.dashboard-accounts')
  expect(accounts).not.toBeNull()
  const cards = within(accounts as HTMLElement).getAllByRole('article')
  expect(cards.map((card) => card.querySelector('h2')?.textContent)).toEqual([
    'Efectivo',
    'BCR',
    'BAC',
    'Mutual',
    'Total de cuentas',
  ])
  expect(cards.map((card) => card.className)).toEqual([
    expect.stringContaining('stat-yellow'),
    expect.stringContaining('stat-bcr'),
    expect.stringContaining('stat-bac'),
    expect.stringContaining('stat-mutual'),
    expect.stringContaining('stat-total'),
  ])
  expect(valores(cards)).toEqual(['₡1.000,00', '₡2.000,00', '₡3.000,00', '₡4.000,00', '₡10.000,00'])
  const totals = container.querySelector('.dashboard-totals')
  expect(
    within(totals as HTMLElement)
      .queryAllByRole('heading')
      .map((heading) => heading.textContent),
  ).not.toContain('Total de cuentas')
})

it('el User ve sus cuentas, que suman el total, y su resumen con el gasto Mutual en rojo', async () => {
  session.rol = 'User'
  const { region } = await renderDashboard()
  const headings = within(region)
    .getAllByRole('article')
    .map((card) => card.querySelector('h2')?.textContent)
  expect(headings.slice(0, 4)).toEqual([
    'Lo que tengo',
    'Por cobrar de trabajos',
    'Lo que tengo + por cobrar',
    'Crédito Mutual',
  ])
  expect(within(region).getByRole('heading', { name: 'Cuentas' })).toBeVisible()
  const accounts = region.querySelectorAll('.dashboard-totals')[1]
  expect(accounts).toBeDefined()
  const accountCards = within(accounts as HTMLElement).getAllByRole('article')
  expect(accountCards.map((card) => card.querySelector('h2')?.textContent)).toEqual([
    'Efectivo',
    'BCR',
    'BAC',
    'Mutual',
  ])
  // Cada cuenta muestra su saldo sin el IVA apartado y la suma da «Lo que tengo».
  expect(accountCards[0].querySelector('.stat-value')).toHaveTextContent('₡770,00')
  expect(accountCards[1].querySelector('.stat-value')).toHaveTextContent('₡1.540,00')
  expect(accountCards[2].querySelector('.stat-value')).toHaveTextContent('₡2.310,00')
  expect(accountCards[3].querySelector('.stat-value')).toHaveTextContent('₡3.080,00')
  const suma = accountCards
    .map((card) => Number(card.querySelector('.stat-value')?.textContent?.replace(/[^\d]/g, '')))
    .reduce((a, b) => a + b, 0)
  expect(suma).toBe(770000)
  const totals = region.querySelector('.dashboard-totals')
  const cards = within(totals as HTMLElement).getAllByRole('article')
  expect(cards.map((card) => card.querySelector('h2')?.textContent)).toEqual([
    'Lo que tengo',
    'Por cobrar de trabajos',
    'Lo que tengo + por cobrar',
    'Crédito Mutual',
  ])
  expect(region).not.toHaveTextContent('sin IVA')
  expect(region).not.toHaveTextContent('Saldo pendiente de trabajos sin anular')
  expect(cards[0].className).toContain('stat-total')
  expect(cards[3].className).toContain('stat-red')
  expect(cards[3].querySelector('.stat-value')).toHaveTextContent('₡2.500,00')
  expect(cards[3]).toHaveTextContent('Gastado en la tarjeta Mutual')
})

it('el User ve el saldo completo de cada cuenta cuando no hay IVA apartado', async () => {
  const cuentas = await cuentasDelUser({ ivaPorPagar: 0, loQueTengoSinIva: 10000 })
  expect(cuentas).toEqual(['₡1.000,00', '₡2.000,00', '₡3.000,00', '₡4.000,00'])
})

it('el User reparte el IVA en proporción y la suma de cuentas da «Lo que tengo»', async () => {
  const cuentas = await cuentasDelUser({})
  expect(cuentas).toEqual(['₡770,00', '₡1.540,00', '₡2.310,00', '₡3.080,00'])
})

it('el User ve montos negativos en las cuentas cuando el IVA supera el total', async () => {
  const cuentas = await cuentasDelUser({ ivaPorPagar: 12000, loQueTengoSinIva: -2000 })
  expect(cuentas).toEqual(['-₡200,00', '-₡400,00', '-₡600,00', '-₡800,00'])
})

it('el User ve cero en sus cuentas cuando no hay saldo en ninguna', async () => {
  const cuentas = await cuentasDelUser({
    saldoEfectivo: 0,
    saldoBcr: 0,
    saldoBac: 0,
    saldoMutual: 0,
    totalCuentas: 0,
    ivaPorPagar: 0,
    loQueTengoSinIva: 0,
  })
  expect(cuentas).toEqual(['₡0,00', '₡0,00', '₡0,00', '₡0,00'])
})

it('el User ajusta el redondeo en la última cuenta para que la suma cuadre', async () => {
  const cuentas = await cuentasDelUser({
    saldoEfectivo: 0.5,
    saldoBcr: 0.5,
    saldoBac: 0.5,
    saldoMutual: 0.5,
    totalCuentas: 2,
    ivaPorPagar: 0.5,
    loQueTengoSinIva: 1.5,
  })
  expect(cuentas).toEqual(['₡0,38', '₡0,38', '₡0,38', '₡0,36'])
})
