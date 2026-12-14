import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../../src/features/auth/context/AuthContext'
import { apiRequest } from '../../src/shared/api/httpClient'
import { HistorialTrabajos } from '../../src/features/reportes/HistorialTrabajos'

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

beforeEach(() => {
  vi.mocked(apiRequest).mockResolvedValue(pagina)
})

function ultimaUrl() {
  const calls = vi.mocked(apiRequest).mock.calls
  return new URL(calls[calls.length - 1][0], 'http://localhost')
}

it('separa los viajes de Vagoneta de las horas de Vagoneta en el filtro de servicio', async () => {
  const user = userEvent.setup()
  render(
    <AuthContext.Provider value={auth}>
      <HistorialTrabajos />
    </AuthContext.Provider>,
  )
  await waitFor(() => expect(apiRequest).toHaveBeenCalled())
  expect(ultimaUrl().searchParams.has('modalidadCobro')).toBe(false)

  await user.selectOptions(screen.getByLabelText('Servicio'), 'Vagoneta-Viaje')
  await waitFor(() => expect(ultimaUrl().searchParams.get('modalidadCobro')).toBe('Viaje'))
  expect(ultimaUrl().searchParams.get('tipoServicio')).toBe('Vagoneta')

  await user.selectOptions(screen.getByLabelText('Servicio'), 'Vagoneta-Hora')
  await waitFor(() => expect(ultimaUrl().searchParams.get('modalidadCobro')).toBe('Hora'))
  expect(ultimaUrl().searchParams.get('tipoServicio')).toBe('Vagoneta')

  await user.selectOptions(screen.getByLabelText('Servicio'), 'Vagoneta')
  await waitFor(() => expect(ultimaUrl().searchParams.has('modalidadCobro')).toBe(false))
  expect(ultimaUrl().searchParams.get('tipoServicio')).toBe('Vagoneta')

  await user.selectOptions(screen.getByLabelText('Servicio'), 'BackHoe')
  await waitFor(() => expect(ultimaUrl().searchParams.get('tipoServicio')).toBe('BackHoe'))
  expect(ultimaUrl().searchParams.has('modalidadCobro')).toBe(false)
})
