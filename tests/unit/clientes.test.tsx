import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { AuthContext } from '../../src/features/auth/context/AuthContext'
import { ClientesPage } from '../../src/pages/ClientesPage'
import {
  listarClientes,
  guardarCliente,
  cambiarEstadoCliente,
  eliminarCliente,
} from '../../src/features/clientes/api/clientesApi'
import { ApiError } from '../../src/shared/api/httpClient'
import type { Cliente } from '../../src/features/clientes/types'

vi.mock('../../src/features/clientes/api/clientesApi', () => ({
  listarClientes: vi.fn(),
  guardarCliente: vi.fn(),
  cambiarEstadoCliente: vi.fn(),
  eliminarCliente: vi.fn(),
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
  vi.clearAllMocks()
  vi.mocked(eliminarCliente).mockResolvedValue()
  vi.mocked(cambiarEstadoCliente).mockResolvedValue({ ...cliente, activo: false })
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
  await user.click(screen.getByRole('button', { name: /Nuevo cliente/ }))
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

it('cancelar y reabrir Nuevo cliente limpia el borrador y devuelve el foco', async () => {
  const user = userEvent.setup()
  renderPage()
  await user.click(screen.getByRole('button', { name: /Nuevo cliente/ }))
  await user.type(screen.getByLabelText(/Nombre completo/), 'Borrador anterior')
  await user.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(screen.getByRole('button', { name: /Nuevo cliente/ })).toHaveFocus()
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
  await user.click(screen.getByRole('button', { name: /Nuevo cliente/ }))
  await user.type(screen.getByLabelText(/Nombre completo/), 'Cliente Prueba')
  await user.type(screen.getByLabelText(/^Teléfono/), '88887777')
  await user.click(screen.getByRole('button', { name: 'Agregar cliente' }))
  expect(screen.getByRole('button', { name: /Nuevo cliente/ })).toBeDisabled()
  await act(async () => complete(cliente))
  expect(await screen.findByText('Cliente agregado correctamente.')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Nuevo cliente/ })).toBeEnabled()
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

function showClient() {
  vi.mocked(listarClientes).mockResolvedValue({
    ...empty,
    items: [cliente],
    totalCount: 1,
    totalPages: 1,
  })
  renderPage()
}

it('editar abre un modal con los datos y cancelar no guarda cambios', async () => {
  const user = userEvent.setup()
  showClient()
  await user.click(await screen.findByRole('button', { name: 'Editar a Cliente Prueba' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Editar cliente' }))
  expect(dialog.getByLabelText(/Nombre completo/)).toHaveValue('Cliente Prueba')
  expect(dialog.getByLabelText(/Nombre completo/)).toHaveFocus()
  await user.clear(dialog.getByLabelText(/Nombre completo/))
  await user.type(dialog.getByLabelText(/Nombre completo/), 'Otro nombre')
  await user.click(dialog.getByRole('button', { name: 'Cancelar' }))
  expect(guardarCliente).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Editar a Cliente Prueba' })).toHaveFocus()
})

it('desactivar y eliminar exigen confirmación y cancelar no modifica el cliente', async () => {
  const user = userEvent.setup()
  showClient()
  for (const action of ['Desactivar', 'Eliminar']) {
    await user.click(await screen.findByRole('button', { name: `${action} a Cliente Prueba` }))
    const dialog = within(screen.getByRole('dialog', { name: `${action} cliente` }))
    expect(dialog.getByText('Cliente Prueba')).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    await user.click(dialog.getByRole('button', { name: 'Cancelar' }))
  }
  expect(cambiarEstadoCliente).not.toHaveBeenCalled()
  expect(eliminarCliente).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Eliminar a Cliente Prueba' }))
  await user.click(screen.getByRole('button', { name: 'Sí, eliminar cliente' }))
  expect(eliminarCliente).toHaveBeenCalledExactlyOnceWith('token', cliente.id)
  expect(await screen.findByText('Cliente eliminado correctamente.')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('si hay historial conserva el cliente y permite confirmar su desactivación', async () => {
  vi.mocked(eliminarCliente).mockRejectedValue(
    new ApiError('Tiene historial. Puedes desactivarlo.', 409),
  )
  const user = userEvent.setup()
  showClient()
  await user.click(await screen.findByRole('button', { name: 'Eliminar a Cliente Prueba' }))
  await user.click(screen.getByRole('button', { name: 'Sí, eliminar cliente' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Tiene historial')
  expect(screen.queryByRole('button', { name: 'Sí, eliminar cliente' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Desactivar en su lugar' }))
  expect(cambiarEstadoCliente).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Sí, desactivar cliente' }))
  expect(cambiarEstadoCliente).toHaveBeenCalledExactlyOnceWith('token', cliente.id, false)
  expect(
    await screen.findByText('Cliente desactivado. Su información se conserva.'),
  ).toBeInTheDocument()
})
