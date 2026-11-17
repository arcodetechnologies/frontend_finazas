import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { AuthContext } from '../../src/features/auth/context/AuthContext'
import { listarClientes } from '../../src/features/clientes/api/clientesApi'
import type { Cliente } from '../../src/features/clientes/types'
import {
  anularTrabajo,
  guardarTrabajo,
  listarCuentas,
  listarTrabajos,
  obtenerSiguienteCodigo,
} from '../../src/features/trabajos/api/trabajosApi'
import type { Cuenta, Trabajo } from '../../src/features/trabajos/types'
import { TrabajosPage } from '../../src/pages/TrabajosPage'

vi.mock('../../src/features/estadisticas/api/estadisticasApi', () => ({
  obtenerEstadisticasTrabajos: vi.fn().mockResolvedValue({
    totalTrabajos: 0,
    conSaldo: 0,
    pagados: 0,
    pendientes: 0,
    parciales: 0,
    anulados: 0,
    facturado: 0,
    cobrado: 0,
    porCobrar: 0,
  }),
}))

vi.mock('../../src/features/trabajos/api/trabajosApi', () => ({
  listarTrabajos: vi.fn(),
  obtenerSiguienteCodigo: vi.fn(),
  guardarTrabajo: vi.fn(),
  anularTrabajo: vi.fn(),
  listarCuentas: vi.fn(),
  crearCuenta: vi.fn(),
}))
vi.mock('../../src/features/clientes/api/clientesApi', () => ({
  listarClientes: vi.fn(),
  guardarCliente: vi.fn(),
  cambiarEstadoCliente: vi.fn(),
}))

const cliente: Cliente = {
  id: 'cliente-1',
  nombreCompleto: 'Cliente Prueba',
  telefono: '+50688887777',
  correo: null,
  direccion: null,
  notas: null,
  activo: true,
}
const cuenta: Cuenta = {
  id: 'cuenta-1',
  nombreCuenta: 'Caja principal',
  saldoActual: 0,
  activa: true,
}
const trabajo: Trabajo = {
  id: 'trabajo-1',
  codigoTrabajo: 'TRB-0001',
  clienteId: cliente.id,
  nombreCliente: cliente.nombreCompleto,
  cuentaId: null,
  nombreCuenta: null,
  tipoServicio: 'BackHoe',
  fechaTrabajo: '2026-11-16',
  cantidadHoras: 2.3,
  tarifaPorHora: 1_000,
  subtotal: 2_500,
  porcentajeIva: 13,
  montoTotal: 2_825,
  montoAbonado: 0,
  saldoPendiente: 2_825,
  descripcion: 'Trabajo de prueba',
  pagadoInmediato: false,
  estado: 'Pendiente',
  fechaCreacion: '2026-11-16T12:00:00Z',
  fechaActualizacion: '2026-11-16T12:00:00Z',
  fechaAnulacion: null,
  motivoAnulacion: null,
}
const emptyPage = {
  items: [],
  page: 1,
  pageSize: 10,
  totalCount: 0,
  totalPages: 0,
  gananciasDelPeriodo: 0,
}
const emptyClientes = {
  items: [cliente],
  page: 1,
  pageSize: 100,
  totalCount: 1,
  totalPages: 1,
}

beforeEach(() => {
  vi.mocked(listarTrabajos).mockResolvedValue(emptyPage)
  vi.mocked(obtenerSiguienteCodigo).mockResolvedValue({ codigoSugerido: 'TRB-0005' })
  vi.mocked(guardarTrabajo).mockResolvedValue(trabajo)
  vi.mocked(anularTrabajo).mockResolvedValue({
    ...trabajo,
    estado: 'Anulado',
    fechaAnulacion: '2026-11-16T18:00:00Z',
    motivoAnulacion: 'Duplicado',
  })
  vi.mocked(listarCuentas).mockResolvedValue([cuenta])
  vi.mocked(listarClientes).mockResolvedValue(emptyClientes)
})

function renderPage(rol = 'Admin') {
  return render(
    <AuthContext.Provider
      value={{
        session: {
          accessToken: 'token',
          expiresAt: '2099-01-01T00:00:00Z',
          user: { id: 'u1', nombreCompleto: 'Ana', correo: 'ana@example.test', rol },
        },
        notice: '',
        isRestoring: false,
        restoreError: '',
        retryRestore: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
        refreshUser: vi.fn(),
      }}
    >
      <TrabajosPage />
    </AuthContext.Provider>,
  )
}

async function completarTrabajo(user: ReturnType<typeof userEvent.setup>, minutos = '30') {
  await waitFor(() => expect(screen.getByLabelText(/Código del trabajo/)).toHaveValue('TRB-0005'))
  await user.selectOptions(await screen.findByLabelText(/Cliente/), cliente.id)
  await user.selectOptions(screen.getByLabelText(/Tipo de servicio/), 'BackHoe')
  await user.clear(screen.getByLabelText('Horas completas'))
  await user.type(screen.getByLabelText('Horas completas'), '2')
  await user.clear(screen.getByLabelText('Minutos'))
  await user.type(screen.getByLabelText('Minutos'), minutos)
  await user.type(screen.getByLabelText(/Tarifa por hora/), '1000')
  await user.clear(screen.getByLabelText(/IVA/))
  await user.type(screen.getByLabelText(/IVA/), '13')
}

it('sugiere el código, calcula horas y minutos y registra el pago inmediato con su cuenta', async () => {
  vi.mocked(guardarTrabajo).mockResolvedValue({
    ...trabajo,
    cuentaId: cuenta.id,
    nombreCuenta: cuenta.nombreCuenta,
    pagadoInmediato: true,
    estado: 'Pagado',
    montoAbonado: 2_825,
    saldoPendiente: 0,
  })
  const user = userEvent.setup()
  renderPage()
  await completarTrabajo(user)
  expect(await screen.findByText(/825,00/)).toBeInTheDocument()
  await user.click(screen.getByRole('checkbox', { name: /Registrar pago inmediato/ }))
  await user.selectOptions(screen.getByLabelText(/Cuenta que recibe el pago/), cuenta.id)
  await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
  await waitFor(() =>
    expect(guardarTrabajo).toHaveBeenCalledWith(
      'token',
      expect.objectContaining({
        codigoTrabajo: 'TRB-0005',
        clienteId: cliente.id,
        cantidadHoras: 2.3,
        tarifaPorHora: 1_000,
        porcentajeIva: 13,
        pagadoInmediato: true,
        cuentaId: cuenta.id,
      }),
      undefined,
    ),
  )
  expect(await screen.findByRole('status')).toHaveTextContent('Trabajo registrado correctamente.')
  expect(await screen.findByRole('heading', { name: 'TRB-0001' })).toBeInTheDocument()
})

it('exige una cuenta antes de enviar un pago inmediato', async () => {
  vi.mocked(listarCuentas).mockResolvedValue([])
  const user = userEvent.setup()
  renderPage()
  await completarTrabajo(user)
  await user.click(screen.getByRole('checkbox', { name: /Registrar pago inmediato/ }))
  await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Selecciona una cuenta')
  expect(guardarTrabajo).not.toHaveBeenCalled()
})

it.each([
  { label: /Tarifa por hora/, value: '1000.001', message: 'máximo dos decimales' },
  { label: /Tarifa por hora/, value: '10000000000', message: 'no puede superar' },
  { label: 'Horas completas', value: '1000000', message: 'no pueden superar' },
  { label: 'Minutos', value: '60', message: 'entre 00 y 59' },
  { label: 'Minutos', value: '', message: 'Completa las horas y los minutos' },
])(
  'rechaza $label con valor $value antes de enviarlo al backend',
  async ({ label, value, message }) => {
    const user = userEvent.setup()
    renderPage()
    await completarTrabajo(user)
    await user.clear(screen.getByLabelText(label))
    if (value) await user.type(screen.getByLabelText(label), value)
    await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(guardarTrabajo).not.toHaveBeenCalled()
  },
)

it('busca clientes fuera de los primeros 100 y conserva la selección mientras cambian los resultados', async () => {
  const distante = {
    ...cliente,
    id: 'cliente-101',
    nombreCompleto: 'Cliente fuera de la primera página',
  }
  vi.mocked(listarClientes).mockImplementation(async (_token, query) =>
    query.search
      ? { ...emptyClientes, items: [distante] }
      : { ...emptyClientes, totalCount: 101, totalPages: 2 },
  )
  const user = userEvent.setup()
  renderPage()
  await completarTrabajo(user)
  await user.type(screen.getByLabelText('Buscar cliente por nombre, teléfono o correo'), 'fuera')
  await screen.findByRole('option', { name: distante.nombreCompleto })
  expect(screen.getByLabelText(/^Cliente/)).toHaveValue(cliente.id)
  expect(screen.getByLabelText('Horas completas')).toHaveValue(2)
  await user.selectOptions(screen.getByLabelText(/^Cliente/), distante.id)
  await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
  await waitFor(() =>
    expect(guardarTrabajo).toHaveBeenCalledWith(
      'token',
      expect.objectContaining({ clienteId: distante.id }),
      undefined,
    ),
  )
  expect(listarCuentas).toHaveBeenCalledOnce()
})

it('conserva el borrador ante un rechazo del servidor y permite corregir o reintentar', async () => {
  vi.mocked(guardarTrabajo).mockRejectedValueOnce(new Error('Ya existe un trabajo con ese código.'))
  const user = userEvent.setup()
  renderPage()
  await completarTrabajo(user)
  await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe un trabajo')
  expect(screen.getByLabelText('Horas completas')).toHaveValue(2)
  expect(screen.getByLabelText('Minutos')).toHaveValue(30)
  expect(screen.getByLabelText(/Código del trabajo/)).toHaveValue('TRB-0005')
  await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
  expect(await screen.findByText('Trabajo registrado correctamente.')).toBeInTheDocument()
})

it('un usuario diario no encuentra controles de anulación ni de creación de cuentas', async () => {
  vi.mocked(listarCuentas).mockResolvedValue([])
  vi.mocked(listarTrabajos).mockResolvedValue({
    ...emptyPage,
    items: [trabajo],
    totalCount: 1,
    totalPages: 1,
    gananciasDelPeriodo: 0,
  })
  const user = userEvent.setup()
  renderPage('User')
  await user.click(
    await screen.findByRole('button', {
      name: `Ver ${trabajo.codigoTrabajo} ${cliente.nombreCompleto}`,
    }),
  )
  expect(screen.getByRole('button', { name: 'Editar trabajo' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Anular trabajo' })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: /Nuevo trabajo/ }))
  await user.click(screen.getByRole('checkbox', { name: /Registrar pago inmediato/ }))
  expect(screen.queryByRole('button', { name: /Crear una cuenta/ })).not.toBeInTheDocument()
  expect(screen.getByText(/Un administrador debe crear una cuenta activa/)).toBeInTheDocument()
})

it('con abonos registrados solo permite editar la descripción', async () => {
  const pagado = {
    ...trabajo,
    estado: 'Pagado' as const,
    pagadoInmediato: true,
    cuentaId: cuenta.id,
    nombreCuenta: cuenta.nombreCuenta,
    montoAbonado: 2_825,
    saldoPendiente: 0,
  }
  vi.mocked(listarTrabajos).mockResolvedValue({
    ...emptyPage,
    items: [pagado],
    totalCount: 1,
    totalPages: 1,
    gananciasDelPeriodo: 2_825,
  })
  const user = userEvent.setup()
  renderPage()
  await user.click(
    await screen.findByRole('button', {
      name: `Ver ${pagado.codigoTrabajo} ${cliente.nombreCompleto}`,
    }),
  )
  expect(screen.queryByRole('button', { name: 'Anular trabajo' })).not.toBeInTheDocument()
  expect(screen.getByText(/No puedes anular un trabajo con abonos/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Editar trabajo' }))
  expect(screen.getByText(/solo puedes editar la descripción/)).toBeInTheDocument()
  expect(screen.getByLabelText(/Código del trabajo/)).toBeDisabled()
  expect(screen.getByLabelText(/Descripción/)).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Guardar descripción' })).toBeInTheDocument()
})

it('el administrador anula con motivo y conserva el historial visible', async () => {
  vi.mocked(listarTrabajos).mockResolvedValue({
    ...emptyPage,
    items: [trabajo],
    totalCount: 1,
    totalPages: 1,
    gananciasDelPeriodo: 0,
  })
  const user = userEvent.setup()
  renderPage()
  await user.click(
    await screen.findByRole('button', {
      name: `Ver ${trabajo.codigoTrabajo} ${cliente.nombreCompleto}`,
    }),
  )
  await user.click(screen.getByRole('button', { name: 'Anular trabajo' }))
  await user.type(screen.getByLabelText(/Motivo de la anulación/), 'Duplicado')
  await user.click(screen.getByRole('button', { name: 'Confirmar anulación' }))
  await waitFor(() => expect(anularTrabajo).toHaveBeenCalledWith('token', trabajo.id, 'Duplicado'))
  expect(
    await screen.findByText('El trabajo quedó anulado y conserva todo su historial.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /Anulado el/ })).toBeInTheDocument()
  expect(screen.getByText('Duplicado')).toBeInTheDocument()
})
