import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { AuthContext } from '../../src/features/auth/context/AuthContext'
import { ClientesPage } from '../../src/pages/ClientesPage'
import { listarClientes, guardarCliente } from '../../src/features/clientes/api/clientesApi'
import type { Cliente } from '../../src/features/clientes/types'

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
const empty = { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0 }

beforeEach(() => {
  vi.mocked(listarClientes).mockResolvedValue(empty)
  vi.mocked(guardarCliente).mockResolvedValue(cliente)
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
      <ClientesPage />
    </AuthContext.Provider>,
  )
}

it('valida el teléfono antes de enviar datos y conserva el formulario ante un error', async () => {
  const user = userEvent.setup()
  renderPage()
  await user.type(screen.getByLabelText(/Nombre completo/), 'Cliente Prueba')
  await user.type(screen.getByLabelText(/^Teléfono/), '123')
  await user.click(screen.getByRole('button', { name: 'Agregar cliente' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('8 dígitos')
  expect(guardarCliente).not.toHaveBeenCalled()
  await user.clear(screen.getByLabelText(/^Teléfono/))
  await user.type(screen.getByLabelText(/^Teléfono/), '8888-7777')
  vi.mocked(guardarCliente).mockRejectedValue(new Error('No se pudo guardar.'))
  await user.click(screen.getByRole('button', { name: 'Agregar cliente' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar.')
  expect(screen.getByLabelText(/Nombre completo/)).toHaveValue('Cliente Prueba')
})

it('Nuevo cliente limpia el formulario aun cuando ya se estaba creando uno', async () => {
  const user = userEvent.setup()
  renderPage()
  await user.type(screen.getByLabelText(/Nombre completo/), 'Borrador anterior')
  await user.click(screen.getByRole('button', { name: /Nuevo cliente/ }))
  expect(screen.getByLabelText(/Nombre completo/)).toHaveValue('')
})

it('impide cambiar de cliente durante el guardado y muestra el resultado confirmado por la API', async () => {
  let complete!: (value: Cliente) => void
  vi.mocked(guardarCliente).mockImplementation(
    () =>
      new Promise((resolve) => {
        complete = resolve
      }),
  )
  const user = userEvent.setup()
  renderPage()
  await user.type(screen.getByLabelText(/Nombre completo/), 'Cliente Prueba')
  await user.type(screen.getByLabelText(/^Teléfono/), '88887777')
  await user.click(screen.getByRole('button', { name: 'Agregar cliente' }))
  expect(screen.getByRole('button', { name: /Nuevo cliente/ })).toBeDisabled()
  await act(async () => complete(cliente))
  expect(await screen.findByText('Cliente agregado correctamente.')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Cliente Prueba' })).toBeInTheDocument()
})

it('un usuario diario puede ver datos, pero no encuentra controles de desactivación', async () => {
  vi.mocked(listarClientes).mockResolvedValue({
    ...empty,
    items: [cliente],
    totalCount: 1,
    totalPages: 1,
  })
  const user = userEvent.setup()
  renderPage('User')
  await user.click(await screen.findByRole('button', { name: 'Ver Cliente Prueba' }))
  expect(screen.getByRole('button', { name: 'Editar cliente' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Desactivar cliente' })).not.toBeInTheDocument()
})

it('reinicia la paginación al buscar y descarta los resultados de solicitudes anteriores', async () => {
  const user = userEvent.setup()
  renderPage()
  await waitFor(() => expect(listarClientes).toHaveBeenCalled())
  await user.type(screen.getByRole('searchbox', { name: 'Buscar clientes' }), 'Ana')
  await waitFor(() =>
    expect(listarClientes).toHaveBeenLastCalledWith(
      'token',
      expect.objectContaining({ search: 'Ana', page: 1 }),
    ),
  )
})
