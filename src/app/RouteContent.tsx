import { Component, Suspense, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router'

class RouteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed)
      return (
        <main className="dashboard-main" id="main-content" tabIndex={-1}>
          <h1>No pudimos cargar esta sección</h1>
          <p role="alert">Revisa tu conexión e inténtalo nuevamente.</p>
          <button className="button-primary" onClick={() => window.location.reload()}>
            Reintentar
          </button>
        </main>
      )
    return this.props.children
  }
}

export function RouteContent() {
  const { pathname } = useLocation()
  return (
    <RouteErrorBoundary key={pathname}>
      <Suspense
        fallback={
          <main className="dashboard-main" id="main-content" tabIndex={-1}>
            <p role="status">Cargando sección…</p>
          </main>
        }
      >
        <Outlet />
      </Suspense>
    </RouteErrorBoundary>
  )
}
