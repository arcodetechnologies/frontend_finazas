import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { obtenerEstadisticasTrabajos } from '../../src/features/estadisticas/api/estadisticasApi'
import { StatCards } from '../../src/shared/ui/StatCards'

afterEach(() => vi.unstubAllGlobals())
it('consulta los indicadores al servidor con los filtros sin limitarse a la página visible', async () => {
  const values = {
    totalTrabajos: 42,
    conSaldo: 20,
    pagados: 20,
    pendientes: 12,
    parciales: 8,
    anulados: 2,
    facturado: 100000,
    cobrado: 60000,
    porCobrar: 40000,
  }
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(values)))
  vi.stubGlobal('fetch', fetch)
  expect(
    await obtenerEstadisticasTrabajos('token', {
      search: 'Cliente 100%_',
      estado: 'Parcial',
      tipoServicio: 'BackHoe',
    }),
  ).toEqual(values)
  const url = new URL(fetch.mock.calls[0][0] as string, 'http://localhost')
  expect(url.pathname).toBe('/api/estadisticas/trabajos')
  expect(url.searchParams.get('search')).toBe('Cliente 100%_')
  expect(url.searchParams.get('estado')).toBe('Parcial')
  expect(url.searchParams.has('pageSize')).toBe(false)
})
it('rechaza indicadores inválidos en lugar de mostrar cifras inventadas', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"totalTrabajos":"42"}')))
  await expect(
    obtenerEstadisticasTrabajos('token', { search: '', estado: 'todos', tipoServicio: 'todos' }),
  ).rejects.toThrow('No se pudieron leer')
})
it('las tarjetas muestran carga y permiten reintentar un error conservando el mismo componente', async () => {
  const user = userEvent.setup(),
    retry = vi.fn()
  const items = [
    { label: 'Trabajos totales', value: 42, icon: 'briefcase' as const, tone: 'mint' as const },
  ]
  const view = render(<StatCards items={items} isLoading />)
  expect(screen.queryByText('42')).not.toBeInTheDocument()
  view.rerender(<StatCards items={items} isLoading={false} error="Sin conexión" onRetry={retry} />)
  await user.click(screen.getByRole('button', { name: 'Reintentar indicadores' }))
  expect(retry).toHaveBeenCalledOnce()
  view.rerender(<StatCards items={items} isLoading={false} />)
  expect(screen.getByText('42')).toBeInTheDocument()
})
