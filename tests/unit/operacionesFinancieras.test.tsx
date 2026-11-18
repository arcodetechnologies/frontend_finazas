import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi, afterEach } from 'vitest'
import { OperacionForm } from '../../src/features/finanzas/components/OperacionForm'
import { apiRequest, onTokenExpired } from '../../src/shared/api/httpClient'
import { isGasto } from '../../src/features/tesoreria/types'
import { paginaValida } from '../../src/features/finanzas/types'
import { useFinancieroEditor } from '../../src/features/finanzas/hooks/useFinancieroEditor'

afterEach(() => vi.unstubAllGlobals())
it('un reintento mantiene la misma operación; cambiar el monto identifica un intento nuevo', async () => {
  const user = userEvent.setup(),
    submit = vi.fn().mockRejectedValue(new Error('Conexión interrumpida'))
  render(
    <OperacionForm label="Registrar gasto" onSubmit={submit}>
      <label>
        Monto
        <input name="monto" defaultValue="100" />
      </label>
    </OperacionForm>,
  )
  await user.click(screen.getByRole('button', { name: 'Registrar gasto' }))
  expect(await screen.findByRole('alert')).toHaveFocus()
  expect(screen.getByLabelText('Monto')).toHaveValue('100')
  await user.click(screen.getByRole('button', { name: 'Registrar gasto' }))
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(2))
  expect(submit.mock.calls[0][1]).toBe(submit.mock.calls[1][1])
  await user.clear(screen.getByLabelText('Monto'))
  await user.type(screen.getByLabelText('Monto'), '200')
  await user.click(screen.getByRole('button', { name: 'Registrar gasto' }))
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(3))
  expect(submit.mock.calls[2][1]).not.toBe(submit.mock.calls[0][1])
})

it('el editor entrega el error al formulario y libera el bloqueo para corregir y reintentar', async () => {
  const saved = vi.fn()
  const { result } = renderHook(() => useFinancieroEditor<{ id: string }>(saved))
  act(() => result.current.open('abono', { id: 'deuda-1' }))
  const failure = new Error('La cuenta no tiene saldo suficiente.')
  await act(async () => {
    await expect(
      result.current.run(
        async () => {
          throw failure
        },
        'Pago registrado',
        { throwOnError: true },
      ),
    ).rejects.toBe(failure)
  })
  expect(result.current.error).toBe(failure.message)
  expect(result.current.mode).toBe('abono')
  expect(result.current.selected?.id).toBe('deuda-1')
  expect(result.current.isBusy).toBe(false)
  expect(saved).not.toHaveBeenCalled()
  await act(async () => {
    await result.current.run(async () => {}, 'Pago registrado', { throwOnError: true })
  })
  expect(result.current.mode).toBe('closed')
  expect(saved).toHaveBeenCalledOnce()
})

it('las confirmaciones conservan sus errores en el editor sin generar un rechazo sin capturar', async () => {
  const { result } = renderHook(() => useFinancieroEditor<{ id: string }>(vi.fn()))
  act(() => result.current.open('anular', { id: 'deuda-1' }))
  await act(async () => {
    await expect(
      result.current.run(async () => {
        throw new Error('La deuda tiene pagos vigentes.')
      }, 'Anulada'),
    ).resolves.toBeUndefined()
  })
  expect(result.current.error).toBe('La deuda tiene pagos vigentes.')
  expect(result.current.mode).toBe('anular')
  expect(result.current.isBusy).toBe(false)
})
it('descargar PDF renueva una sesión vencida y conserva la respuesta binaria', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response('{}', { status: 401 }))
    .mockResolvedValueOnce(
      new Response('%PDF-1.4', { headers: { 'Content-Type': 'application/pdf' } }),
    )
  vi.stubGlobal('fetch', fetch)
  const remove = onTokenExpired(async () => 'renovado')
  try {
    const blob = await apiRequest('/reportes/trabajos.pdf', {
      accessToken: 'vencido',
      responseType: 'blob',
    })
    expect((blob as Blob).type).toBe('application/pdf')
    expect(await (blob as Blob).text()).toBe('%PDF-1.4')
    expect(new Headers(fetch.mock.calls[1][1].headers).get('Authorization')).toBe('Bearer renovado')
  } finally {
    remove()
  }
})
it('rechaza páginas financieras malformadas antes de mostrarlas como saldos reales', () => {
  expect(
    paginaValida({ items: [], page: 1, pageSize: 10, totalCount: 0, totalVigente: '100' }, isGasto),
  ).toBe(false)
  expect(
    paginaValida(
      { items: [{ id: 'incompleto' }], page: 1, pageSize: 10, totalCount: 1, totalVigente: 100 },
      isGasto,
    ),
  ).toBe(false)
})
