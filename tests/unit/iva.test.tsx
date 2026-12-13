import { useState } from 'react'
import { act, render, renderHook, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '../../src/shared/api/httpClient'
import { useRemoteData } from '../../src/shared/hooks/useRemoteData'
import { ResumenIva } from '../../src/features/estadisticas/components/ResumenIva'
import {
  reiniciarContadorIva,
  type ResumenFinanciero,
} from '../../src/features/estadisticas/api/estadisticasApi'

vi.mock('../../src/features/estadisticas/api/estadisticasApi', () => ({
  reiniciarContadorIva: vi.fn(),
}))

const summary: ResumenFinanciero = {
  saldoEfectivo: 10000,
  saldoBcr: 0,
  saldoBac: 0,
  saldoMutual: 0,
  totalCuentas: 10000,
  totalFacturado: 12300,
  totalFacturadoSinIva: 10000,
  saldoPendienteTarjetaMutual: 0,
  prestamosPorCobrar: 0,
  porCobrarTotal: 2300,
  saldoDisponible: 10000,
  porCobrar: 2300,
  ingresosNetosMes: 0,
  gastosMes: 0,
  periodoDesde: '2026-12-01',
  periodoHasta: '2026-12-31',
  deudasPorPagar: 0,
  pagosDeudasMes: 0,
  actualizadoEn: '2026-12-05T18:00:00Z',
  ivaPorPagar: 2300,
  loQueTengoSinIva: 7700,
  ivaResetAt: null,
}
const after = {
  ...summary,
  ivaPorPagar: 0,
  loQueTengoSinIva: 10000,
  ivaResetAt: '2026-12-05T20:15:00Z',
}
beforeEach(() => {
  vi.mocked(reiniciarContadorIva).mockReset()
  vi.mocked(reiniciarContadorIva).mockResolvedValue(after)
})

it('una lectura anterior al corte no restaura el IVA viejo ni deja el resumen cargando', async () => {
  let resolveOld!: (value: ResumenFinanciero) => void
  let resolveNew!: (value: ResumenFinanciero) => void
  const oldLoad = vi.fn(
    () =>
      new Promise<ResumenFinanciero>((resolve) => {
        resolveOld = resolve
      }),
  )
  const newLoad = vi.fn(
    () =>
      new Promise<ResumenFinanciero>((resolve) => {
        resolveNew = resolve
      }),
  )
  const { result, rerender } = renderHook(({ load }) => useRemoteData(load), {
    initialProps: { load: oldLoad },
  })
  await waitFor(() => expect(oldLoad).toHaveBeenCalledOnce())
  const replace = result.current.replaceData
  rerender({ load: newLoad })
  await waitFor(() => expect(newLoad).toHaveBeenCalledOnce())
  act(() => replace(after))
  expect(result.current.isLoading).toBe(false)
  await act(async () => {
    resolveOld(summary)
    resolveNew(summary)
  })
  expect(result.current.data).toEqual(after)
  expect(result.current.isLoading).toBe(false)
})

function Fixture({
  isAdmin = true,
  initial = summary,
  refresh = vi.fn(),
}: {
  isAdmin?: boolean
  initial?: ResumenFinanciero
  refresh?: () => void
}) {
  const [value, setValue] = useState(initial)
  return (
    <ResumenIva
      token="token"
      isAdmin={isAdmin}
      summary={value}
      isLoading={false}
      error=""
      onRefresh={refresh}
      onReset={setValue}
    />
  )
}

it('muestra IVA y dinero sin IVA y solo reinicia tras confirmar, sin esperar otra consulta', async () => {
  const user = userEvent.setup()
  render(<Fixture />)
  expect(screen.getByText('₡2.300,00')).toBeVisible()
  expect(screen.getByText('₡7.700,00')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Reiniciar contador de IVA' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(/trabajos anteriores conservarán/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Sí, reiniciar IVA' })).toBeDisabled()
  expect(reiniciarContadorIva).not.toHaveBeenCalled()
  await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
  expect(reiniciarContadorIva).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Reiniciar contador de IVA' }))
  if (screen.getByRole('button', { name: 'Sí, reiniciar IVA' }).hasAttribute('disabled'))
    await user.type(screen.getByLabelText('Escribe corte para confirmar'), 'corte')
  await user.click(screen.getByRole('button', { name: 'Sí, reiniciar IVA' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(reiniciarContadorIva).toHaveBeenCalledExactlyOnceWith('token', null, 'corte')
  expect(screen.getByText('₡0,00')).toBeVisible()
  expect(screen.getByText('₡10.000,00')).toBeVisible()
  expect(screen.getByRole('status')).toHaveTextContent('Contador de IVA reiniciado')
  expect(screen.getByText(/^Último corte:/)).toHaveTextContent('5 dic 2026')
})

it('los usuarios sin rol administrador ven los montos y el corte sin botón de reinicio', () => {
  render(<Fixture isAdmin={false} initial={after} />)
  expect(screen.getByText('₡10.000,00')).toBeVisible()
  expect(screen.getByText(/^Último corte:/)).toBeVisible()
  expect(
    screen.queryByRole('button', { name: 'Reiniciar contador de IVA' }),
  ).not.toBeInTheDocument()
})

it('conserva un importe negativo cuando el IVA supera el saldo disponible', () => {
  render(<Fixture initial={{ ...summary, loQueTengoSinIva: -200 }} />)
  expect(screen.getByText('-₡200,00')).toBeVisible()
})

it('si cambió el corte compartido descarta la confirmación antigua y actualiza el resumen', async () => {
  const refresh = vi.fn()
  vi.mocked(reiniciarContadorIva).mockRejectedValue(
    new ApiError('El contador de IVA ya fue reiniciado.', 409),
  )
  const user = userEvent.setup()
  render(<Fixture refresh={refresh} />)
  await user.click(screen.getByRole('button', { name: 'Reiniciar contador de IVA' }))
  if (screen.getByRole('button', { name: 'Sí, reiniciar IVA' }).hasAttribute('disabled'))
    await user.type(screen.getByLabelText('Escribe corte para confirmar'), 'corte')
  await user.click(screen.getByRole('button', { name: 'Sí, reiniciar IVA' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('ya fue reiniciado')
  expect(refresh).toHaveBeenCalledOnce()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('un error de red conserva la confirmación y el importe anterior para reintentar', async () => {
  vi.mocked(reiniciarContadorIva).mockRejectedValueOnce(new Error('Sin conexión'))
  const user = userEvent.setup()
  render(<Fixture initial={after} />)
  await user.click(screen.getByRole('button', { name: 'Reiniciar contador de IVA' }))
  if (screen.getByRole('button', { name: 'Sí, reiniciar IVA' }).hasAttribute('disabled'))
    await user.type(screen.getByLabelText('Escribe corte para confirmar'), 'corte')
  await user.click(screen.getByRole('button', { name: 'Sí, reiniciar IVA' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión')
  expect(screen.getByRole('dialog')).toBeVisible()
  if (screen.getByRole('button', { name: 'Sí, reiniciar IVA' }).hasAttribute('disabled'))
    await user.type(screen.getByLabelText('Escribe corte para confirmar'), 'corte')
  await user.click(screen.getByRole('button', { name: 'Sí, reiniciar IVA' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(reiniciarContadorIva).toHaveBeenLastCalledWith('token', after.ivaResetAt, 'corte')
})
