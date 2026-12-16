import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../../src/features/auth/context/AuthContext'
import { apiRequest } from '../../src/shared/api/httpClient'
import { HistorialTrabajos } from '../../src/features/reportes/HistorialTrabajos'
import { descargarPdf } from '../../src/features/reportes/descargarPdf'
import type { Trabajo } from '../../src/features/trabajos/types'

vi.mock('../../src/shared/api/httpClient', () => ({ apiRequest: vi.fn() }))
vi.mock('../../src/features/clientes/api/clientesApi', () => ({
  listarClientes: vi.fn().mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 100,
    totalCount: 0,
    totalPages: 0,
  }),
}))
vi.mock('../../src/features/reportes/descargarPdf', () => ({ descargarPdf: vi.fn() }))
vi.mock('../../src/features/reportes/VistaPreviaPdf', () => ({ VistaPreviaPdf: () => null }))

const pagina = {
  items: [],
  page: 1,
  pageSize: 10,
  totalCount: 0,
  totalPages: 0,
  gananciasDelPeriodo: 0,
  totalHoras: 0,
  horasPorServicio: {},
  totalViajes: 0,
  totalFacturado: 0,
  totalPendiente: 0,
  totalSubtotal: 0,
  totalIva: 0,
}

function trabajo(overrides: Partial<Trabajo> = {}): Trabajo {
  return {
    id: 'trabajo-1',
    codigoTrabajo: 'TRB-100',
    clienteId: 'cliente-1',
    nombreCliente: 'Cliente Uno',
    cuentaId: null,
    nombreCuenta: null,
    tipoServicio: 'BackHoe',
    modalidadCobro: 'Hora',
    fechaTrabajo: '2026-02-01',
    cantidadHoras: 1,
    tarifaPorHora: 50000,
    subtotal: 50000,
    porcentajeIva: 0,
    montoTotal: 50000,
    montoAbonado: 0,
    saldoPendiente: 50000,
    descripcion: 'Excavación',
    pagadoInmediato: false,
    estado: 'Pendiente',
    fechaCreacion: '2026-02-01T00:00:00Z',
    fechaActualizacion: '2026-02-01T00:00:00Z',
    fechaAnulacion: null,
    motivoAnulacion: null,
    ...overrides,
  }
}

const seleccionado = trabajo()

const auth = {
  session: {
    accessToken: 'token',
    refreshToken: 'refresh',
    user: { id: 'u1', nombreCompleto: 'Admin Prueba', correo: 'a@b.c', rol: 'Admin' },
  },
  notice: '',
  isRestoring: false,
  restoreError: '',
  retryRestore: () => {},
  signIn: async () => {},
  signOut: async () => {},
  refreshUser: async () => {},
} as unknown as AuthContextValue

function urls() {
  return vi.mocked(apiRequest).mock.calls.map(([path]) => new URL(path, 'http://localhost'))
}

function ultimaUrlDelReporte() {
  return urls()
    .filter((url) => url.pathname === '/trabajos' && !url.searchParams.has('search'))
    .at(-1)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(descargarPdf).mockResolvedValue()
  vi.mocked(apiRequest).mockImplementation(async (path) => {
    const url = new URL(path, 'http://localhost')
    if (url.searchParams.has('search'))
      return { ...pagina, items: [seleccionado], totalCount: 1, totalPages: 1 }
    return pagina
  })
})

async function renderYBuscar() {
  const user = userEvent.setup()
  render(
    <AuthContext.Provider value={auth}>
      <HistorialTrabajos />
    </AuthContext.Provider>,
  )
  await waitFor(() => expect(ultimaUrlDelReporte()).toBeDefined())
  await user.type(screen.getByLabelText('Buscar trabajo para agregar'), 'TRB-100')
  return { user, boton: await screen.findByRole('button', { name: 'Agregar TRB-100 al reporte' }) }
}

it('agrega un trabajo buscado y lo envía junto con los filtros del reporte', async () => {
  const { user, boton } = await renderYBuscar()

  await user.click(boton)

  expect(screen.getByText(/Se incluirán 1 trabajo específico/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Quitar TRB-100 del reporte' })).toBeInTheDocument()
  await waitFor(() =>
    expect(ultimaUrlDelReporte()?.searchParams.getAll('ids')).toEqual(['trabajo-1']),
  )
  expect(ultimaUrlDelReporte()?.searchParams.get('excluirAnulados')).toBe('true')

  await user.click(screen.getByRole('button', { name: 'Descargar reporte PDF' }))
  await waitFor(() => expect(descargarPdf).toHaveBeenCalled())
  const rutaPdf = vi.mocked(descargarPdf).mock.calls[0][1]
  expect(new URL(rutaPdf, 'http://localhost').searchParams.getAll('ids')).toEqual(['trabajo-1'])
})

it('quita un trabajo agregado y deja de enviarlo en el reporte', async () => {
  const { user, boton } = await renderYBuscar()
  await user.click(boton)
  await waitFor(() =>
    expect(ultimaUrlDelReporte()?.searchParams.getAll('ids')).toEqual(['trabajo-1']),
  )

  await user.click(screen.getByRole('button', { name: 'Quitar TRB-100 del reporte' }))

  await waitFor(() => expect(ultimaUrlDelReporte()?.searchParams.has('ids')).toBe(false))
  expect(screen.queryByText(/Se incluirán 1 trabajo específico/)).not.toBeInTheDocument()
})

it('no agrega dos veces el mismo trabajo', async () => {
  const { user, boton } = await renderYBuscar()
  await user.click(boton)

  const botonAgregado = screen.getByRole('button', { name: 'Agregar TRB-100 al reporte' })
  expect(botonAgregado).toBeDisabled()
  expect(botonAgregado).toHaveTextContent('Agregado')
  expect(ultimaUrlDelReporte()?.searchParams.getAll('ids')).toEqual(['trabajo-1'])
})
