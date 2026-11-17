import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { ProtectedRoute } from '../features/auth/components/ProtectedRoute'
import { SessionRecovery } from '../features/auth/components/SessionRecovery'
import { useAuth } from '../features/auth/hooks/useAuth'
import { LoginPage } from '../pages/LoginPage'
import { DashboardPage } from '../pages/DashboardPage'
import { ClientesPage } from '../pages/ClientesPage'
import { AppLayout } from './layouts/AppLayout'

export function AppRouter() {
  const { session, isRestoring, restoreError } = useAuth()
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = `Easy Finanzas | ${pathname === '/dashboard' ? 'Inicio' : pathname === '/clientes' ? 'Clientes' : 'Iniciar sesión'}`
  }, [pathname])

  if (isRestoring || restoreError) return <SessionRecovery />

  return (
    <Routes>
      <Route
        path="/login"
        element={session ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/clientes" element={<ClientesPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={session ? '/dashboard' : '/login'} replace />} />
    </Routes>
  )
}
