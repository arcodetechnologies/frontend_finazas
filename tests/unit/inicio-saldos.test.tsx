import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { ClientesConSaldo } from '../../src/features/estadisticas/components/ClientesConSaldo'

afterEach(() => vi.unstubAllGlobals())

it('carga únicamente los diez clientes de la página solicitada y cambia de página desde el servidor', async () => {
  const user = userEvent.setup()
  const items = Array.from({ length: 11 }, (_, i) => ({
    clienteId: `id-${i + 1}`,
    nombreCliente: `Cliente ${String(i + 1).padStart(2, '0')}`,
    totalPendiente: 500.5 + i,
  }))
  const fetch = vi.fn().mockImplementation(async (input: string) => {
    const page = Number(new URL(input, 'http://localhost').searchParams.get('page'))
    return new Response(
      JSON.stringify({
        items: items.slice((page - 1) * 10, page * 10),
        page,
        pageSize: 10,
        totalCount: 11,
        totalPages: 2,
      }),
    )
  })
  vi.stubGlobal('fetch', fetch)
  render(<ClientesConSaldo token="token" />)
  const table = await screen.findByRole('table', { name: 'Clientes con saldo pendiente' })
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map((x) => x.textContent),
  ).toEqual(['Cliente', 'Total por pagar'])
  expect(within(table).getAllByRole('row')).toHaveLength(11)
  expect(within(table).getByText('₡500,50')).toBeVisible()
  expect(screen.queryByText('Cliente 11')).not.toBeInTheDocument()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0][0]).toBe('/api/estadisticas/clientes-con-saldo?page=1')
  await user.click(screen.getByRole('button', { name: 'Página siguiente' }))
  expect(await screen.findByText('Cliente 11')).toBeVisible()
  expect(screen.queryByText('Cliente 01')).not.toBeInTheDocument()
  expect(screen.getAllByRole('row')).toHaveLength(2)
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(fetch.mock.calls[1][0]).toBe('/api/estadisticas/clientes-con-saldo?page=2')
  expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Página anterior' }))
  expect(await screen.findByText('Cliente 01')).toBeVisible()
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('informa cuando no hay clientes pendientes y omite la paginación', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [],
          page: 1,
          pageSize: 10,
          totalCount: 0,
          totalPages: 0,
        }),
      ),
    ),
  )
  render(<ClientesConSaldo token="token" />)
  expect(await screen.findByText('No hay clientes con saldo pendiente.')).toBeVisible()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Página siguiente' })).not.toBeInTheDocument()
})

it('no presenta saldos inválidos y permite reintentar la consulta', async () => {
  const user = userEvent.setup()
  const body = {
    items: [{ clienteId: 'id', nombreCliente: 'Cliente', totalPendiente: '500' }],
    page: 1,
    pageSize: 10,
    totalCount: 1,
    totalPages: 1,
  }
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(body)))
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ ...body, items: [{ ...body.items[0], totalPendiente: 500 }] })),
    )
  vi.stubGlobal('fetch', fetch)
  render(<ClientesConSaldo token="token" />)
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron leer los saldos')
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Reintentar' }))
  expect(await screen.findByText('₡500,00')).toBeVisible()
})
