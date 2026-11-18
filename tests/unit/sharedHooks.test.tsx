import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { usePagedDirectory } from '../../src/shared/hooks/usePagedDirectory'
import { useRecordEditor } from '../../src/shared/hooks/useRecordEditor'
import { useDialogForm } from '../../src/shared/hooks/useDialogForm'

it('ajusta una página que dejó de existir después de eliminar registros', async () => {
  const loader = vi.fn(async (filters: { page: number; search: string }) => ({
    items: [],
    page: filters.page,
    pageSize: 10,
    totalCount: 5,
  }))
  const { result } = renderHook(() => usePagedDirectory({ page: 3, search: '' }, loader))
  await waitFor(() => expect(result.current.filters.page).toBe(1))
  await waitFor(() => expect(result.current.isLoading).toBe(false))
  expect(loader).toHaveBeenCalledTimes(2)
  expect(result.current.data?.page).toBe(1)
})

it('cancela la consulta previa e ignora respuestas tardías al cambiar la búsqueda', async () => {
  type Result = { page: number; pageSize: number; totalCount: number; label: string }
  const calls: { signal: AbortSignal; resolve: (value: Result) => void }[] = []
  const loader = vi.fn(
    (_filters: { page: number; search: string }, signal: AbortSignal) =>
      new Promise<Result>((resolve) => calls.push({ signal, resolve })),
  )
  const { result } = renderHook(() => usePagedDirectory({ page: 1, search: '' }, loader))
  await waitFor(() => expect(calls).toHaveLength(1))
  act(() => result.current.filter('search', 'actual'))
  expect(calls[0].signal.aborted).toBe(true)
  await waitFor(() => expect(calls).toHaveLength(2))
  await act(async () => calls[1].resolve({ page: 1, pageSize: 10, totalCount: 1, label: 'actual' }))
  await act(async () => calls[0].resolve({ page: 1, pageSize: 10, totalCount: 1, label: 'viejo' }))
  expect(result.current.data?.label).toBe('actual')
})

it('el editor impide doble envío y conserva el modal y el error cuando falla', async () => {
  const saved = vi.fn()
  const { result } = renderHook(() => useRecordEditor<{ id: string }, 'edit'>(saved))
  act(() => {
    result.current.open('edit', { id: '1' })
  })
  let fail!: (error: Error) => void
  const action = vi.fn(
    () =>
      new Promise<void>((_resolve, reject) => {
        fail = reject
      }),
  )
  let pending!: Promise<void>
  act(() => {
    pending = result.current.run(action, 'Guardado', { throwOnError: true })
    void result.current.run(action, 'Duplicado')
    result.current.close()
  })
  expect(action).toHaveBeenCalledOnce()
  expect(result.current.mode).toBe('edit')
  await act(async () => {
    fail(new Error('Saldo insuficiente'))
    await expect(pending).rejects.toThrow('Saldo insuficiente')
  })
  expect(result.current.mode).toBe('edit')
  expect(result.current.error).toBe('Saldo insuficiente')
  expect(result.current.isBusy).toBe(false)
  expect(saved).not.toHaveBeenCalled()
})

it('la finalización del formulario anterior no desbloquea un modal nuevo', () => {
  const { result, rerender } = renderHook((props) => useDialogForm(props), {
    initialProps: { mode: 'create', formKey: 1 },
  })
  const oldCallback = result.current[1]
  act(() => oldCallback(true))
  rerender({ mode: 'create', formKey: 2 })
  act(() => result.current[1](true))
  act(() => oldCallback(false))
  expect(result.current[0]).toBe(true)
  act(() => result.current[1](false))
  expect(result.current[0]).toBe(false)
})
