import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { AbonoForm } from '../../src/features/abonos/components/AbonoForm'
import { AbonoDetalle } from '../../src/features/abonos/components/AbonoDetalle'
import { buscarTrabajosPendientes } from '../../src/features/abonos/api/abonosApi'
import { listarCuentas } from '../../src/features/cuentas/api/cuentasApi'
import type { Trabajo } from '../../src/features/trabajos/types'
import type { Abono } from '../../src/features/abonos/types'

vi.mock('../../src/features/abonos/api/abonosApi', () => ({ buscarTrabajosPendientes: vi.fn() }))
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
  render(<AbonoDetalle abono={abono} isAdmin={false} pending={false} onAnular={vi.fn()} />)
  expect(screen.queryByRole('button', { name: 'Anular abono' })).not.toBeInTheDocument()
})
it('Admin debe indicar un motivo antes de confirmar una anulación', async () => {
  const user = userEvent.setup(),
    anular = vi.fn().mockResolvedValue(undefined)
  render(<AbonoDetalle abono={abono} isAdmin pending={false} onAnular={anular} />)
  await user.click(screen.getByRole('button', { name: 'Anular abono' }))
  await user.click(screen.getByRole('button', { name: 'Confirmar anulación' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Indica un motivo')
  expect(anular).not.toHaveBeenCalled()
  await user.type(screen.getByLabelText(/Motivo de anulación/), 'Registro duplicado')
  await user.click(screen.getByRole('button', { name: 'Confirmar anulación' }))
  await waitFor(() => expect(anular).toHaveBeenCalledWith('Registro duplicado'))
})
