import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { CuentaForm } from '../../src/features/cuentas/components/CuentaForm'
import { CuentasPage } from '../../src/pages/CuentasPage'
import { listarCuentas, listarMovimientos } from '../../src/features/cuentas/api/cuentasApi'

vi.mock('../../src/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ session: { accessToken: 'token', user: { rol: 'User' } } }),
}))
vi.mock('../../src/features/cuentas/api/cuentasApi', () => ({
  listarCuentas: vi.fn(),
  listarMovimientos: vi.fn(),
  guardarCuenta: vi.fn(),
  cambiarEstadoCuenta: vi.fn(),
}))
const cuenta = { id: 'cuenta-1', nombreCuenta: 'Caja principal', saldoActual: 500, activa: true }
beforeEach(() => {
  vi.mocked(listarCuentas).mockResolvedValue([cuenta])
  vi.mocked(listarMovimientos).mockResolvedValue({
    cuenta,
    items: [],
    page: 1,
    pageSize: 10,
    totalPages: 0,
    totalCount: 0,
    totalEntradas: 0,
    totalSalidas: 0,
  })
})
it('exige nombre y muestra un saldo inicial opcional al crear', async () => {
  const user = userEvent.setup(),
    save = vi.fn()
  render(<CuentaForm pending={false} onSave={save} onCancel={vi.fn()} />)
  await user.click(screen.getByRole('button', { name: 'Guardar cuenta' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Escribe un nombre')
  expect(save).not.toHaveBeenCalled()
  expect(screen.getByLabelText(/Saldo inicial/)).toHaveValue('')
})
it('renombra sin enviar saldo ni perder el nombre ante un error del servidor', async () => {
  const user = userEvent.setup(),
    save = vi
      .fn()
      .mockRejectedValueOnce(new Error('El nombre ya existe.'))
      .mockResolvedValue(undefined)
  render(<CuentaForm cuenta={cuenta} pending={false} onSave={save} onCancel={vi.fn()} />)
  expect(screen.queryByLabelText(/Saldo inicial/)).not.toBeInTheDocument()
  const input = screen.getByLabelText(/Nombre de la cuenta/)
  await user.clear(input)
  await user.type(input, '  SINPE BCR  ')
  await user.click(screen.getByRole('button', { name: 'Guardar cuenta' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('ya existe')
  expect(input).toHaveValue('  SINPE BCR  ')
  await user.click(screen.getByRole('button', { name: 'Guardar cuenta' }))
  await waitFor(() => expect(save).toHaveBeenLastCalledWith('SINPE BCR'))
})
it('User puede consultar saldos y movimientos pero no crear, renombrar ni desactivar', async () => {
  const user = userEvent.setup()
  render(<CuentasPage />)
  await user.click(await screen.findByRole('button', { name: 'Ver detalle del registro cuenta-1' }))
  await screen.findByRole('heading', { name: 'Movimientos de la cuenta' })
  expect(screen.queryByRole('button', { name: /Nueva cuenta/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Renombrar cuenta' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Desactivar cuenta' })).not.toBeInTheDocument()
  await waitFor(() => expect(listarMovimientos).toHaveBeenCalled())
})

it('permite registrar saldo inicial positivo al crear la cuenta', async () => {
  const user = userEvent.setup(),
    save = vi.fn().mockResolvedValue(undefined)
  render(<CuentaForm pending={false} onSave={save} onCancel={vi.fn()} />)
  await user.type(screen.getByLabelText(/Nombre de la cuenta/), 'Caja con apertura')
  await user.type(screen.getByLabelText(/Saldo inicial/), '1250.50')
  await user.click(screen.getByRole('button', { name: 'Guardar cuenta' }))
  await waitFor(() => expect(save).toHaveBeenCalledWith('Caja con apertura', 1250.5))
})

it('permite elegir el grupo sin depender del nombre de la cuenta', async () => {
  const user = userEvent.setup(),
    save = vi.fn().mockResolvedValue(undefined)
  render(<CuentaForm pending={false} onSave={save} onCancel={vi.fn()} />)
  await user.type(screen.getByLabelText(/Nombre de la cuenta/), 'Reserva')
  await user.selectOptions(screen.getByLabelText('Grupo de la cuenta'), 'Efectivo')
  await user.click(screen.getByRole('button', { name: 'Guardar cuenta' }))
  await waitFor(() => expect(save).toHaveBeenCalledWith('Reserva', undefined, 'Efectivo'))
})
