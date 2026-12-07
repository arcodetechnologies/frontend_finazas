import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { AuthContext } from '../../src/features/auth/context/AuthContext'
import { listarClientes } from '../../src/features/clientes/api/clientesApi'
import type { Cliente } from '../../src/features/clientes/types'
import {
  anularTrabajo,
  eliminarTrabajo,
  guardarTrabajo,
  listarCuentas,
  listarTrabajos,
  obtenerSiguienteCodigo,
} from '../../src/features/trabajos/api/trabajosApi'
import type { Cuenta, Trabajo } from '../../src/features/trabajos/types'
import { calcularVistaPreviaViajes } from '../../src/features/trabajos/types'
import { obtenerEstadisticasTrabajos } from '../../src/features/estadisticas/api/estadisticasApi'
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
  eliminarTrabajo: vi.fn(),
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
  totalHoras: 0,
  horasPorServicio: {},
}
const emptyClientes = {
  items: [cliente],
  page: 1,
  pageSize: 100,
  totalCount: 1,
  totalPages: 1,
}

beforeEach(() => {
  vi.mocked(eliminarTrabajo).mockResolvedValue()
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

it('calcula viajes con IVA y rechaza cantidades fraccionarias, tarifas inválidas y desbordes', () => {
  expect(calcularVistaPreviaViajes(3, 2000.5, 13)).toEqual({
    subtotal: 6001.5,
    montoIva: 780.2,
    montoTotal: 6781.7,
  })
  expect(calcularVistaPreviaViajes(1.5, 1000, 0)).toBeNull()
  expect(calcularVistaPreviaViajes(0, 1000, 0)).toBeNull()
  expect(calcularVistaPreviaViajes(1, 1.001, 0)).toBeNull()
  expect(calcularVistaPreviaViajes(999999, 9999999999.99, 100)).toBeNull()
})

it('Vagoneta permite registrar viajes sin horas y conserva el IVA y los montos numéricos', async () => {
  const user = userEvent.setup()
  renderPage()
  await user.click(screen.getByRole('button', { name: '+ Nuevo trabajo' }))
  await waitFor(() => expect(screen.getByLabelText(/Código del trabajo/)).toHaveValue('TRB-0005'))
  expect(screen.queryByLabelText(/Forma de cobro/)).not.toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText(/^Cliente/), cliente.id)
  await user.selectOptions(screen.getByLabelText(/Tipo de servicio/), 'Vagoneta')
  await user.selectOptions(screen.getByLabelText(/Forma de cobro/), 'Viaje')
  expect(screen.queryByLabelText('Horas completas')).not.toBeInTheDocument()
  await user.clear(screen.getByLabelText(/Cantidad de viajes/))
  await user.type(screen.getByLabelText(/Cantidad de viajes/), '1.5')
  await user.type(screen.getByLabelText(/Precio por viaje/), '2000,50')
  await user.clear(screen.getByLabelText(/IVA/))
  await user.type(screen.getByLabelText(/IVA/), '13')
  await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'La cantidad de viajes debe ser un entero',
  )
  expect(guardarTrabajo).not.toHaveBeenCalled()
  await user.clear(screen.getByLabelText(/Cantidad de viajes/))
  await user.type(screen.getByLabelText(/Cantidad de viajes/), '3')
  expect(screen.getByText('₡6.781,70')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
  await waitFor(() =>
    expect(guardarTrabajo).toHaveBeenCalledWith(
      'token',
      expect.objectContaining({
        tipoServicio: 'Vagoneta',
        modalidadCobro: 'Viaje',
        cantidadViajes: 3,
        tarifaPorViaje: 2000.5,
        cantidadHoras: 0,
        tarifaPorHora: 0,
        porcentajeIva: 13,
      }),
      undefined,
    ),
  )
})

it('al volver de viajes a BackHoe conserva horas y minutos sin enviar campos de viajes', async () => {
  const user = userEvent.setup()
  renderPage()
  await completarTrabajo(user)
  await user.selectOptions(screen.getByLabelText(/Tipo de servicio/), 'Vagoneta')
  await user.selectOptions(screen.getByLabelText(/Forma de cobro/), 'Viaje')
  await user.selectOptions(screen.getByLabelText(/Tipo de servicio/), 'BackHoe')
  expect(screen.queryByLabelText(/Forma de cobro/)).not.toBeInTheDocument()
  expect(screen.getByLabelText('Horas completas')).toHaveValue(2)
  expect(screen.getByLabelText('Minutos')).toHaveValue(30)
  await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
  await waitFor(() =>
    expect(guardarTrabajo).toHaveBeenCalledWith(
      'token',
      expect.objectContaining({
        tipoServicio: 'BackHoe',
        modalidadCobro: 'Hora',
        cantidadViajes: null,
        tarifaPorViaje: null,
        cantidadHoras: 2.3,
        tarifaPorHora: 1000,
      }),
      undefined,
    ),
  )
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
  await user.click(screen.getByRole('button', { name: '+ Nuevo trabajo' }))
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
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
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
  { horas: '', minutos: '10', cantidadHoras: 0.1, subtotal: '₡4.000,00' },
  { horas: '0', minutos: '10', cantidadHoras: 0.1, subtotal: '₡4.000,00' },
  { horas: '1', minutos: '', cantidadHoras: 1, subtotal: '₡24.000,00' },
])('registra $horas horas y $minutos minutos con cobro proporcional', async (caso) => {
  const user = userEvent.setup()
  renderPage()
  await completarTrabajo(user)
  await user.clear(screen.getByLabelText('Horas completas'))
  if (caso.horas) await user.type(screen.getByLabelText('Horas completas'), caso.horas)
  await user.clear(screen.getByLabelText('Minutos'))
  if (caso.minutos) await user.type(screen.getByLabelText('Minutos'), caso.minutos)
  await user.clear(screen.getByLabelText(/Tarifa por hora/))
  await user.type(screen.getByLabelText(/Tarifa por hora/), '24000')
  await user.clear(screen.getByLabelText(/IVA/))
  await user.type(screen.getByLabelText(/IVA/), '0')
  expect(screen.getByText('Subtotal').nextElementSibling).toHaveTextContent(caso.subtotal)
  await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
  await waitFor(() =>
    expect(guardarTrabajo).toHaveBeenCalledWith(
      'token',
      expect.objectContaining({ cantidadHoras: caso.cantidadHoras, tarifaPorHora: 24000 }),
      undefined,
    ),
  )
})

it.each([
  { horas: '', minutos: '' },
  { horas: '0', minutos: '0' },
])('rechaza duración cero con horas "$horas" y minutos "$minutos"', async (caso) => {
  const user = userEvent.setup()
  renderPage()
  await completarTrabajo(user)
  await user.clear(screen.getByLabelText('Horas completas'))
  if (caso.horas) await user.type(screen.getByLabelText('Horas completas'), caso.horas)
  await user.clear(screen.getByLabelText('Minutos'))
  if (caso.minutos) await user.type(screen.getByLabelText('Minutos'), caso.minutos)
  await user.click(screen.getByRole('button', { name: 'Registrar trabajo' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('al menos un minuto')
  expect(guardarTrabajo).not.toHaveBeenCalled()
})

it.each([
  { label: /Tarifa por hora/, value: '1000.001', message: 'máximo dos decimales' },
  { label: /Tarifa por hora/, value: '10000000000', message: 'no puede superar' },
  { label: 'Horas completas', value: '1000000', message: 'no pueden superar' },
  { label: 'Minutos', value: '60', message: 'entre 00 y 59' },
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
    totalHoras: 0,
    horasPorServicio: {},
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

  await user.click(screen.getByRole('button', { name: 'Cerrar' }))
  await user.click(screen.getByRole('button', { name: /Nuevo trabajo/ }))
  await user.click(screen.getByRole('checkbox', { name: /Registrar pago inmediato/ }))
  expect(screen.queryByRole('button', { name: /Crear una cuenta/ })).not.toBeInTheDocument()
  expect(screen.getByText(/Un administrador debe crear una cuenta activa/)).toBeInTheDocument()
})

it('con abonos registrados permite editar todos los datos del trabajo', async () => {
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
    totalHoras: 0,
    horasPorServicio: {},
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
  expect(screen.getByText(/Puedes cambiar todos los datos/)).toBeInTheDocument()
  expect(screen.getByLabelText(/Código del trabajo/)).toBeEnabled()
  expect(screen.getByLabelText(/Horas completas/)).toBeEnabled()
  expect(screen.getByLabelText(/Descripción/)).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument()
})

it('el administrador anula con motivo y conserva el historial visible', async () => {
  vi.mocked(listarTrabajos).mockResolvedValue({
    ...emptyPage,
    items: [trabajo],
    totalCount: 1,
    totalPages: 1,
    gananciasDelPeriodo: 0,
    totalHoras: 0,
    horasPorServicio: {},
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
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

function showWork(work: Trabajo = trabajo) {
  vi.mocked(listarTrabajos).mockResolvedValue({
    ...emptyPage,
    items: [work],
    totalCount: 1,
    totalPages: 1,
  })
  renderPage()
}

it('editar desde la tabla abre el modal y cancelar conserva el trabajo', async () => {
  const user = userEvent.setup()
  showWork()
  await user.click(await screen.findByRole('button', { name: `Editar ${trabajo.codigoTrabajo}` }))
  const dialog = within(screen.getByRole('dialog', { name: 'Editar trabajo' }))
  expect(dialog.getByLabelText(/Código del trabajo/)).toHaveValue(trabajo.codigoTrabajo)
  await user.type(dialog.getByLabelText(/Descripción/), ' borrador')
  await user.click(dialog.getByRole('button', { name: 'Cancelar' }))
  expect(guardarTrabajo).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('eliminar exige confirmación y cancelar no borra el trabajo', async () => {
  const user = userEvent.setup()
  showWork()
  await user.click(await screen.findByRole('button', { name: `Eliminar ${trabajo.codigoTrabajo}` }))
  expect(screen.getByRole('dialog', { name: 'Eliminar trabajo' })).toHaveTextContent(
    trabajo.nombreCliente,
  )
  await user.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(eliminarTrabajo).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: `Eliminar ${trabajo.codigoTrabajo}` }))
  await user.click(screen.getByRole('button', { name: 'Sí, eliminar trabajo' }))
  expect(eliminarTrabajo).toHaveBeenCalledExactlyOnceWith('token', trabajo.id)
  expect(await screen.findByText('Trabajo eliminado correctamente.')).toBeInTheDocument()
})

it('el historial de abonos impide eliminar incluso después de una reversión', async () => {
  const user = userEvent.setup()
  showWork({ ...trabajo, tieneHistorialAbonos: true })
  expect(
    await screen.findByRole('button', { name: `Eliminar ${trabajo.codigoTrabajo}` }),
  ).toBeDisabled()
  await user.click(screen.getByRole('button', { name: `Editar ${trabajo.codigoTrabajo}` }))
  expect(screen.getByLabelText(/Código del trabajo/)).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled()
})

it('bloquea el cierre y dobles envíos mientras la eliminación está pendiente', async () => {
  let resolve!: () => void
  vi.mocked(eliminarTrabajo).mockImplementation(
    () =>
      new Promise<void>((complete) => {
        resolve = complete
      }),
  )
  const user = userEvent.setup()
  showWork()
  await user.click(await screen.findByRole('button', { name: `Eliminar ${trabajo.codigoTrabajo}` }))
  await user.click(screen.getByRole('button', { name: 'Sí, eliminar trabajo' }))
  expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Cerrar ventana' })).toBeDisabled()
  expect(eliminarTrabajo).toHaveBeenCalledTimes(1)
  await act(async () => resolve())
  expect(await screen.findByText('Trabajo eliminado correctamente.')).toBeInTheDocument()
})

it('conserva la confirmación y muestra un rechazo del servidor al eliminar', async () => {
  vi.mocked(eliminarTrabajo).mockRejectedValueOnce(new Error('El trabajo tiene abonos.'))
  const user = userEvent.setup()
  showWork()
  await user.click(await screen.findByRole('button', { name: `Eliminar ${trabajo.codigoTrabajo}` }))
  await user.click(screen.getByRole('button', { name: 'Sí, eliminar trabajo' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('tiene abonos')
  expect(screen.getByRole('dialog', { name: 'Eliminar trabajo' })).toBeInTheDocument()
})

it('presenta seis indicadores del backend con colones y vuelve a consultarlos al filtrar', async () => {
  vi.mocked(obtenerEstadisticasTrabajos).mockResolvedValueOnce({
    totalTrabajos: 7,
    pagados: 4,
    pendientes: 1,
    parciales: 1,
    anulados: 1,
    conSaldo: 2,
    facturado: 100000,
    cobrado: 80000,
    porCobrar: 20000,
  })
  const user = userEvent.setup()
  renderPage()
  const stats = within(screen.getByRole('region', { name: 'Estadísticas de trabajos' }))
  expect(await stats.findByText('₡100.000,00')).toBeInTheDocument()
  expect(stats.getByText('₡80.000,00')).toBeInTheDocument()
  expect(stats.getByText('₡20.000,00')).toBeInTheDocument()
  expect(stats.getAllByRole('article')).toHaveLength(6)
  await screen.findByRole('option', { name: cliente.nombreCompleto })
  expect(listarClientes).toHaveBeenCalledWith('token', expect.objectContaining({ pageSize: 100 }))
  await user.selectOptions(screen.getByLabelText('Filtrar por tipo de servicio'), 'BackHoe')
  await waitFor(() =>
    expect(obtenerEstadisticasTrabajos).toHaveBeenLastCalledWith(
      'token',
      expect.objectContaining({ tipoServicio: 'BackHoe' }),
      expect.any(AbortSignal),
    ),
  )
})

it('aplica cliente exacto y fechas al listado y a los indicadores y vuelve a la primera página', async () => {
  vi.mocked(listarTrabajos).mockImplementation(async (_token, query) => ({
    ...emptyPage,
    items: [trabajo],
    totalCount: 20,
    totalPages: 2,
    page: query.page,
  }))
  const user = userEvent.setup()
  renderPage()
  await screen.findByRole('option', { name: cliente.nombreCompleto })
  await user.click(screen.getByRole('button', { name: 'Página siguiente' }))
  await waitFor(() =>
    expect(listarTrabajos).toHaveBeenLastCalledWith('token', expect.objectContaining({ page: 2 })),
  )
  await user.selectOptions(screen.getByLabelText('Filtrar por cliente'), cliente.id)
  fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-11-01' } })
  fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-11-30' } })
  const filters = { clienteId: cliente.id, fechaDesde: '2026-11-01', fechaHasta: '2026-11-30' }
  await waitFor(() =>
    expect(listarTrabajos).toHaveBeenLastCalledWith(
      'token',
      expect.objectContaining({ ...filters, page: 1 }),
    ),
  )
  await waitFor(() =>
    expect(obtenerEstadisticasTrabajos).toHaveBeenLastCalledWith(
      'token',
      expect.objectContaining(filters),
      expect.any(AbortSignal),
    ),
  )
})
