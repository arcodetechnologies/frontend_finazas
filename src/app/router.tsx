import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { ProtectedRoute } from '../features/auth/components/ProtectedRoute'
import { SessionRecovery } from '../features/auth/components/SessionRecovery'
import { useAuth } from '../features/auth/hooks/useAuth'
import { LoginPage } from '../pages/LoginPage'
import { DashboardPage } from '../pages/DashboardPage'
import { ClientesPage } from '../pages/ClientesPage'
import { TrabajosPage } from '../pages/TrabajosPage'
import { AbonosPage } from '../pages/AbonosPage'
import { CuentasPage } from '../pages/CuentasPage'
import { AppLayout } from './layouts/AppLayout'

const titles: Record<string, string> = {
  '/dashboard': 'Inicio',
  '/clientes': 'Clientes',
  '/trabajos': 'Trabajos',
  '/abonos': 'Abonos',
  '/cuentas': 'Cuentas y cajas',
}

export function AppRouter() {
  const { session, isRestoring, restoreError } = useAuth()
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = `Easy Finanzas | ${titles[pathname] ?? 'Iniciar sesión'}`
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
          <Route path="/trabajos" element={<TrabajosPage />} />
          <Route path="/abonos" element={<AbonosPage />} />
          <Route path="/cuentas" element={<CuentasPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={session ? '/dashboard' : '/login'} replace />} />
    </Routes>
  )
}
