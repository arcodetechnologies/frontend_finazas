import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { LoginForm } from '../../src/features/auth/components/LoginForm'
import { AuthContext } from '../../src/features/auth/context/AuthContext'
import { ApiError } from '../../src/shared/api/httpClient'

afterEach(() => vi.useRealTimers())

it('respeta Retry-After y evita repetir el login durante el bloqueo', async () => {
  const user = userEvent.setup()
  const signIn = vi.fn().mockRejectedValue(new ApiError('Demasiados intentos.', 429, 2))
  render(
    <AuthContext.Provider
      value={{
        session: null,
        notice: '',
        isRestoring: false,
        restoreError: '',
        retryRestore: vi.fn(),
        signIn,
        signOut: vi.fn(),
        refreshUser: vi.fn(),
      }}
    >
      <LoginForm />
    </AuthContext.Provider>,
  )
  await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.test')
  await user.type(screen.getByLabelText('Contraseña'), 'PruebaCorrecta123')
  vi.useFakeTimers()
  await act(async () => {
    fireEvent.submit(screen.getByRole('button', { name: 'Iniciar sesión' }).closest('form')!)
  })
  expect(screen.getByRole('button', { name: 'Espera 2 s' })).toBeDisabled()
  expect(signIn).toHaveBeenCalledTimes(1)
  act(() => vi.advanceTimersByTime(2001))
  expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeEnabled()
})
