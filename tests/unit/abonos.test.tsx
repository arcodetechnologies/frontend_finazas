import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { AbonoForm } from '../../src/features/abonos/components/AbonoForm'
import { AbonoDetalle } from '../../src/features/abonos/components/AbonoDetalle'
import {
  buscarTrabajosPendientes,
  consultarDistribucionCliente,
} from '../../src/features/abonos/api/abonosApi'
import { listarClientes } from '../../src/features/clientes/api/clientesApi'
import { listarCuentas } from '../../src/features/cuentas/api/cuentasApi'
import type { Trabajo } from '../../src/features/trabajos/types'
import type { Abono } from '../../src/features/abonos/types'

vi.mock('../../src/features/abonos/api/abonosApi', () => ({
  buscarTrabajosPendientes: vi.fn(),
  consultarDistribucionCliente: vi.fn(),
}))
vi.mock('../../src/features/clientes/api/clientesApi', () => ({ listarClientes: vi.fn() }))
vi.mock('../../src/features/cuentas/api/cuentasApi', () => ({ listarCuentas: vi.fn() }))
const trabajo: Trabajo = {
  id: 'trabajo-1',
  codigoTrabajo: 'TRB-001',
  clienteId: 'cliente-1',
  nombreCliente: 'Cliente Diario',
  cuentaId: null,
  nombreCuenta: null,
  tipoServicio: 'BackHoe',
  fechaTrabajo: '2026-01-01',
  cantidadHoras: 1,
  tarifaPorHora: 1000,
  subtotal: 1000,
  porcentajeIva: 0,
  montoTotal: 1000,
  montoAbonado: 0,
  saldoPendiente: 1000,
  descripcion: null,
  pagadoInmediato: false,
  estado: 'Pendiente',
  fechaCreacion: '2026-01-01T12:00:00Z',
  fechaActualizacion: '2026-01-01T12:00:00Z',
  fechaAnulacion: null,
  motivoAnulacion: null,
}
const abono: Abono = {
  id: 'abono-1',
  clienteId: 'cliente-1',
  nombreCliente: 'Cliente Diario',
  trabajoId: 'trabajo-1',
  codigoTrabajo: 'TRB-001',
  cuentaId: 'cuenta-1',
  nombreCuenta: 'Caja',
  fechaAbono: '2026-01-01',
  montoAbono: 100,
  nota: null,
  origen: 'Manual',
  fechaRegistro: '2026-01-01T12:00:00Z',
  anulado: false,
  permiteAnular: true,
  fechaAnulacion: null,
  motivoAnulacion: null,
}
beforeEach(() => {
  vi.mocked(buscarTrabajosPendientes).mockResolvedValue({
    items: [trabajo],
    page: 1,
    pageSize: 20,
    totalCount: 1,
    totalPages: 1,
    gananciasDelPeriodo: 0,
    totalHoras: 0,
    horasPorServicio: {},
  })
  vi.mocked(listarCuentas).mockResolvedValue([
    { id: 'cuenta-1', nombreCuenta: 'Caja', saldoActual: 0, activa: true },
  ])
})
async function prepare(onSave = vi.fn().mockResolvedValue(undefined)) {
  const user = userEvent.setup()
  render(<AbonoForm token="token" pending={false} onSave={onSave} />)
  await screen.findByRole('option', { name: /TRB-001/ })
  await user.selectOptions(screen.getByLabelText(/Trabajo pendiente/), 'trabajo-1')
  await user.selectOptions(screen.getByLabelText(/Cuenta que recibe el abono/), 'cuenta-1')
  return { user, onSave }
}
it.each(['0', '1.001', '1000.01'])(
  'no envía montos inválidos o superiores a la deuda: %s',
  async (monto) => {
    const { user, onSave } = await prepare()
    await user.type(screen.getByLabelText(/Monto del abono/), monto)
    await user.click(screen.getByRole('button', { name: 'Registrar abono' }))
    await screen.findByRole('alert')
    expect(onSave).not.toHaveBeenCalled()
  },
)
it('conserva el borrador y la identidad del pago al reintentar tras un fallo de conexión', async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValue(undefined)
  const { user } = await prepare(save)
  await user.type(screen.getByLabelText(/Monto del abono/), '500')
  await user.type(screen.getByLabelText(/Nota o comprobante/), 'Comprobante 123')
  await user.click(screen.getByRole('button', { name: 'Registrar abono' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión')
  await user.click(screen.getByRole('button', { name: 'Registrar abono' }))
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
  expect(save.mock.calls[0][0].operacionId).toBe(save.mock.calls[1][0].operacionId)
  expect(save.mock.calls[1][0]).toMatchObject({
    clienteId: 'cliente-1',
    trabajoId: 'trabajo-1',
    cuentaId: 'cuenta-1',
    montoAbono: 500,
    nota: 'Comprobante 123',
  })
})
it('User consulta el abono sin controles de anulación', () => {
  render(<AbonoDetalle abono={abono} isAdmin={false} onAnular={vi.fn()} />)
  expect(screen.queryByRole('button', { name: 'Eliminar abono' })).not.toBeInTheDocument()
})
it('Admin solicita la anulación y deja la confirmación al diálogo compartido', async () => {
  const user = userEvent.setup(),
    anular = vi.fn()
  render(<AbonoDetalle abono={abono} isAdmin onAnular={anular} />)
  await user.click(screen.getByRole('button', { name: 'Eliminar abono' }))
  expect(anular).toHaveBeenCalledTimes(1)
  expect(screen.queryByLabelText(/Motivo de anulación/)).not.toBeInTheDocument()
})

it('Admin puede borrar un abono anulado con una versión anterior', async () => {
  const user = userEvent.setup(),
    eliminar = vi.fn()
  render(
    <AbonoDetalle
      abono={{ ...abono, anulado: true, permiteAnular: false }}
      isAdmin
      onAnular={eliminar}
    />,
  )
  await user.click(screen.getByRole('button', { name: 'Eliminar abono' }))
  expect(eliminar).toHaveBeenCalledOnce()
})

async function prepareCliente(onSaveCliente = vi.fn().mockResolvedValue(undefined)) {
  vi.mocked(listarClientes).mockResolvedValue({
    items: [
      {
        id: 'cliente-1',
        nombreCompleto: 'Cliente Diario',
        telefono: '88887777',
        correo: null,
        direccion: null,
        notas: null,
        activo: true,
      },
    ],
    page: 1,
    pageSize: 100,
    totalPages: 1,
    totalCount: 1,
  })
  vi.mocked(consultarDistribucionCliente).mockImplementation(async (_token, clienteId, monto) => ({
    clienteId,
    nombreCliente: 'Cliente Diario',
    saldoPendiente: 700,
    trabajosPendientes: 3,
    montoAbono: monto,
    excedente: Math.max(0, monto - 700),
    aplicaciones:
      monto === 500
        ? [
            {
              trabajoId: 'trabajo-1',
              codigoTrabajo: 'TRB-001',
              fechaTrabajo: '2026-01-01',
              saldoAnterior: 200,
              montoAbono: 200,
              saldoRestante: 0,
            },
            {
              trabajoId: 'trabajo-2',
              codigoTrabajo: 'TRB-002',
              fechaTrabajo: '2026-01-02',
              saldoAnterior: 400,
              montoAbono: 300,
              saldoRestante: 100,
            },
          ]
        : [],
  }))
  const onSave = vi.fn()
  const user = userEvent.setup()
  render(<AbonoForm token="token" pending={false} onSave={onSave} onSaveCliente={onSaveCliente} />)
  await user.selectOptions(screen.getByLabelText('Aplicar abono a'), 'cliente')
  await screen.findByRole('option', { name: 'Cliente Diario' })
  await user.selectOptions(screen.getByLabelText('Cliente *'), 'cliente-1')
  await screen.findByText('3 trabajos con saldo pendiente.')
  await user.selectOptions(screen.getByLabelText(/Cuenta que recibe el abono/), 'cuenta-1')
  return { user, onSave, onSaveCliente }
}

it('muestra el reparto con un último trabajo parcial y conserva la operación al reintentar', async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValue(undefined)
  const { user, onSave } = await prepareCliente(save)
  await user.type(screen.getByLabelText(/Monto del abono/), '500')
  const preview = within(await screen.findByRole('region', { name: 'Distribución del abono' }))
  expect(await preview.findByText('TRB-002')).toBeInTheDocument()
  expect(preview.getByText('Pagado')).toBeInTheDocument()
  expect(preview.getByText('Parcial')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Registrar abono' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión')
  await user.click(screen.getByRole('button', { name: 'Registrar abono' }))
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
  expect(save.mock.calls[0][0].operacionId).toBe(save.mock.calls[1][0].operacionId)
  expect(save.mock.calls[1][0]).toMatchObject({
    clienteId: 'cliente-1',
    cuentaId: 'cuenta-1',
    montoAbono: 500,
  })
  expect(save.mock.calls[1][0]).not.toHaveProperty('trabajoId')
  expect(onSave).not.toHaveBeenCalled()
})

it('rechaza un abono general que supera la deuda del cliente', async () => {
  const { user, onSaveCliente } = await prepareCliente()
  await user.type(screen.getByLabelText(/Monto del abono/), '700.01')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'supera el saldo pendiente del cliente',
  )
  await user.click(screen.getByRole('button', { name: 'Registrar abono' }))
  expect(onSaveCliente).not.toHaveBeenCalled()
})
