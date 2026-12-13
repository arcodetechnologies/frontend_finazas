import { lazy, useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { ProtectedRoute } from '../features/auth/components/ProtectedRoute'
import { SessionRecovery } from '../features/auth/components/SessionRecovery'
import { useAuth } from '../features/auth/hooks/useAuth'
import { LoginPage } from '../pages/LoginPage'
import { navigationItems } from './navigation'
import { AppLayout } from './layouts/AppLayout'

import { RouteContent } from './RouteContent'

const DashboardPage = lazy(() =>
  import('../pages/DashboardPage').then((module) => ({ default: module.DashboardPage })),
)
const ClientesPage = lazy(() =>
  import('../pages/ClientesPage').then((module) => ({ default: module.ClientesPage })),
)
const TrabajosPage = lazy(() =>
  import('../pages/TrabajosPage').then((module) => ({ default: module.TrabajosPage })),
)
const AbonosPage = lazy(() =>
  import('../pages/AbonosPage').then((module) => ({ default: module.AbonosPage })),
)
const CuentasPage = lazy(() =>
  import('../pages/CuentasPage').then((module) => ({ default: module.CuentasPage })),
)
const GastosPage = lazy(() =>
  import('../pages/GastosPage').then((module) => ({ default: module.GastosPage })),
)
const TransferenciasPage = lazy(() =>
  import('../pages/TransferenciasPage').then((module) => ({ default: module.TransferenciasPage })),
)
const TransaccionesPage = lazy(() =>
  import('../pages/TransaccionesPage').then((module) => ({ default: module.TransaccionesPage })),
)
const DeudasPage = lazy(() =>
  import('../pages/DeudasPage').then((module) => ({ default: module.DeudasPage })),
)
const PrestamosPage = lazy(() =>
  import('../pages/PrestamosPage').then((module) => ({ default: module.PrestamosPage })),
)
const TarjetasPage = lazy(() =>
  import('../pages/TarjetasPage').then((module) => ({ default: module.TarjetasPage })),
)
const SobresPage = lazy(() =>
  import('../pages/SobresPage').then((module) => ({ default: module.SobresPage })),
)
const CotizacionesPage = lazy(() =>
  import('../pages/CotizacionesPage').then((module) => ({ default: module.CotizacionesPage })),
)
const ReportesPage = lazy(() =>
  import('../pages/ReportesPage').then((module) => ({ default: module.ReportesPage })),
)
const ActividadEconomicaPage = lazy(() =>
  import('../pages/ActividadEconomicaPage').then((module) => ({
    default: module.ActividadEconomicaPage,
  })),
)
const UsuariosPage = lazy(() =>
  import('../pages/UsuariosPage').then((module) => ({ default: module.UsuariosPage })),
)

const titles: Record<string, string> = Object.fromEntries(
  navigationItems.map((item) => [item.path, item.label]),
)

export function AppRouter() {
  const { session, isRestoring, restoreError } = useAuth()
  const { pathname, search, hash } = useLocation()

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
          <Route element={<RouteContent />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route element={<AdminOnlyRoute />}>
              <Route path="/clientes" element={<ClientesPage />} />
              <Route path="/trabajos" element={<TrabajosPage />} />
              <Route path="/abonos" element={<AbonosPage />} />
              <Route path="/cuentas" element={<CuentasPage />} />
              <Route path="/gastos" element={<GastosPage />} />
              <Route path="/transferencias" element={<TransferenciasPage />} />
              <Route path="/transacciones" element={<TransaccionesPage />} />
              <Route path="/deudas" element={<DeudasPage />} />
              <Route path="/prestamos" element={<PrestamosPage />} />
              <Route path="/tarjetas" element={<TarjetasPage />} />
              <Route path="/sobres" element={<SobresPage />} />
              <Route path="/cotizaciones" element={<CotizacionesPage />} />
              <Route path="/reportes" element={<ReportesPage />} />
              <Route
                path="/historial"
                element={<Navigate to={{ pathname: '/reportes', search, hash }} replace />}
              />
              <Route path="/actividad-economica" element={<ActividadEconomicaPage />} />
              <Route path="/usuarios" element={<UsuariosPage />} />
            </Route>
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={session ? '/dashboard' : '/login'} replace />} />
    </Routes>
  )
}

function AdminOnlyRoute() {
  const { session } = useAuth()
  return session?.user.rol === 'Admin' ? <Outlet /> : <Navigate to="/dashboard" replace />
}
