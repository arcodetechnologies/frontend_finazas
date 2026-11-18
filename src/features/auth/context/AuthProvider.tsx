import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError, onTokenExpired, onUnauthorized } from '../../../shared/api/httpClient'
import { getCurrentUser, login, logout, refreshSession } from '../api/authApi'
import type { LoginCredentials, LoginResponse } from '../types'
import { AuthContext } from './AuthContext'

function sessionHint(active?: boolean): boolean {
  try {
    if (active === undefined) return sessionStorage.getItem('easy-finanzas.signed-in') === '1'
    if (active) sessionStorage.setItem('easy-finanzas.signed-in', '1')
    else sessionStorage.removeItem('easy-finanzas.signed-in')
  } catch {
    /* El acceso no depende de Web Storage. Solo guarda una señal sin credenciales. */
  }
  return false
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<LoginResponse | null>(null)
  const [notice, setNotice] = useState('')
  const [isRestoring, setIsRestoring] = useState(true)
  const [restoreError, setRestoreError] = useState('')
  const [revision, setRevision] = useState(0)
  const activeToken = useRef<string | null>(null)
  const attempt = useRef(0)
  const logoutPending = useRef(false)

  const accept = useCallback((response: LoginResponse) => {
    if (Date.parse(response.expiresAt) <= Date.now())
      throw new Error('Tu sesión terminó. Inicia sesión de nuevo.')
    activeToken.current = response.accessToken
    sessionHint(true)
    setSession(response)
    setRestoreError('')
  }, [])

  const clearSession = useCallback((message = '') => {
    attempt.current += 1
    activeToken.current = null
    sessionHint(false)
    setSession(null)
    setNotice(message)
    setRestoreError('')
    setIsRestoring(false)
  }, [])

  const signOut = useCallback(
    async (message = '') => {
      attempt.current += 1
      logoutPending.current = true
      activeToken.current = null
      setSession(null)
      setIsRestoring(true)
      setRestoreError('')
      try {
        await logout()
        logoutPending.current = false
        clearSession(message)
      } catch {
        setRestoreError(
          'No pudimos cerrar la sesión en el servidor. Revisa tu conexión y vuelve a intentar.',
        )
        setIsRestoring(false)
      }
    },
    [clearSession],
  )

  useEffect(() => {
    // Elimina tokens de la versión anterior. El nuevo JWT nunca se persiste en Web Storage.
    try {
      sessionStorage.removeItem('easy-finanzas.session')
    } catch {
      /* Almacenamiento bloqueado. */
    }
    const currentAttempt = ++attempt.current
    let cancelled = false
    void refreshSession()
      .then((response) => {
        if (!cancelled && attempt.current === currentAttempt) accept(response)
      })
      .catch((error: unknown) => {
        if (cancelled || attempt.current !== currentAttempt) return
        if (error instanceof ApiError && error.status === 401)
          clearSession(sessionHint() ? 'Tu sesión terminó. Inicia sesión de nuevo.' : '')
        else
          setRestoreError('No pudimos verificar tu sesión. Revisa tu conexión y vuelve a intentar.')
      })
      .finally(() => {
        if (!cancelled && attempt.current === currentAttempt) setIsRestoring(false)
      })
    return () => {
      cancelled = true
    }
  }, [revision, accept, clearSession])

  const retryRestore = useCallback(() => {
    if (logoutPending.current) {
      void signOut()
      return
    }
    setIsRestoring(true)
    setRestoreError('')
    setRevision((value) => value + 1)
  }, [signOut])

  const signIn = useCallback(
    async (credentials: LoginCredentials) => {
      const currentAttempt = ++attempt.current
      setNotice('')
      const response = await login(credentials)
      if (attempt.current === currentAttempt) accept(response)
    },
    [accept],
  )

  const renew = useCallback(async () => {
    if (logoutPending.current) return null
    const currentAttempt = attempt.current
    try {
      const response = await refreshSession()
      if (attempt.current !== currentAttempt) return null
      accept(response)
      return response.accessToken
    } catch (error) {
      if (attempt.current !== currentAttempt) return null
      if (error instanceof ApiError && error.status === 401) {
        clearSession('Tu sesión terminó o tu acceso cambió. Inicia sesión de nuevo.')
        return null
      }
      setRestoreError('No pudimos renovar tu sesión. Revisa tu conexión y vuelve a intentar.')
      throw error
    }
  }, [accept, clearSession])

  useEffect(
    () =>
      onTokenExpired(async (token) =>
        activeToken.current !== token ? activeToken.current : renew(),
      ),
    [renew],
  )

  useEffect(
    () =>
      onUnauthorized((token) => {
        if (activeToken.current === token)
          void signOut('Tu sesión terminó o tu acceso cambió. Inicia sesión de nuevo.')
      }),
    [signOut],
  )

  const refreshUser = useCallback(async () => {
    if (!session) return
    const token = session.accessToken
    const user = await getCurrentUser(token)
    setSession((current) => (current?.accessToken === token ? { ...current, user } : current))
  }, [session])

  useEffect(() => {
    if (!session) return
    const expiresAt = Date.parse(session.expiresAt)
    const check = () => {
      if (expiresAt - Date.now() <= 30000) void renew().catch(() => {})
    }
    const timer = window.setTimeout(
      () => {
        void renew().catch(() => {})
      },
      Math.max(0, expiresAt - Date.now() - 30000),
    )
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [session, renew])

  const value = useMemo(
    () => ({
      session,
      notice,
      isRestoring,
      restoreError,
      retryRestore,
      signIn,
      signOut,
      refreshUser,
    }),
    [session, notice, isRestoring, restoreError, retryRestore, signIn, signOut, refreshUser],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
