import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../features/auth/hooks/useAuth'
import { Icon } from '../shared/ui/Icon'
import type { IconName } from '../shared/ui/Icon'
import { useRemoteData } from '../shared/hooks/useRemoteData'
import { StatCards } from '../shared/ui/StatCards'
import { obtenerResumen } from '../features/estadisticas/api/estadisticasApi'
import { formatearMoneda } from '../features/trabajos/types'
import './DashboardPage.css'

const modules: { name: string; description: string; icon: IconName; path?: string }[] = [
  {
    name: 'Clientes',
    description: 'Las personas y empresas con las que trabajas.',
    icon: 'users',
    path: '/clientes',
  },
  {
    name: 'Trabajos',
    description: 'Servicios, horas y cuentas por cobrar.',
    icon: 'briefcase',
    path: '/trabajos',
  },
  {
    name: 'Abonos',
    description: 'Cada pago recibido, en el lugar correcto.',
    icon: 'incoming',
    path: '/abonos',
  },
  {
    name: 'Cuentas y cajas',
    description: 'Tu dinero en efectivo y en el banco.',
    icon: 'wallet',
    path: '/cuentas',
  },
]

export function DashboardPage() {
  const { session, refreshUser } = useAuth()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [hasError, setHasError] = useState(false)
  const token = session?.accessToken ?? ''
  const loadStats = useCallback((signal: AbortSignal) => obtenerResumen(token, signal), [token])
  const stats = useRemoteData(loadStats)

  const { user } = session!
  const firstName = user.nombreCompleto.trim().split(/\s+/)[0] || 'de nuevo'
  const initials = user.nombreCompleto
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
  const [today] = useState(() => new Date())
  const date = new Intl.DateTimeFormat('es-CR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Costa_Rica',
  }).format(today)

  async function handleRefresh() {
    setIsRefreshing(true)
    setFeedback('')
    setHasError(false)
    try {
      await refreshUser()
      stats.reload()
      setFeedback('La información de tu cuenta está actualizada.')
    } catch (error) {
      setHasError(true)
      setFeedback(error instanceof Error ? error.message : 'No pudimos actualizar tu cuenta.')
    } finally {
      setIsRefreshing(false)
    }
  }

  return (
    <main className="dashboard-main" id="main-content" tabIndex={-1}>
      <section className="dashboard-heading" aria-labelledby="dashboard-title">
        <div>
          <p className="eyebrow">VISTA GENERAL</p>
          <h1 id="dashboard-title">
            Hola, {firstName}
            <span className="greeting-dot">.</span>
          </h1>
          <p className="dashboard-date">{date}</p>
        </div>
        <span className="access-badge">
          <span />
          Acceso verificado
        </span>
      </section>

      <div className="dashboard-welcome">
        <div>
          <span className="welcome-tag">BIENVENIDO A EASY FINANZAS</span>
          <h2>
            Todo en su lugar.
            <br />
            Más claridad para tu negocio.
          </h2>
          <p>
            Este será tu punto de partida para consultar cuentas,
            <br className="desktop-break" /> trabajos y movimientos, sin perder de vista lo
            importante.
          </p>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <span className="art-ring ring-one" />
          <span className="art-ring ring-two" />
          <div className="art-card">
            <span className="art-card-label">MI NEGOCIO</span>
            <Icon name="chart" size={52} />
            <span className="art-card-line" />
            <span className="art-card-line short" />
          </div>
          <span className="art-check">
            <Icon name="check" size={22} />
          </span>
        </div>
      </div>

      <section aria-labelledby="summary-title">
        <div className="section-heading">
          <h2 id="summary-title">Tu resumen financiero</h2>
          <button className="text-button" onClick={stats.reload} disabled={stats.isLoading}>
            Actualizar resumen
          </button>
        </div>
        <StatCards
          label="Resumen financiero"
          isLoading={stats.isLoading}
          error={stats.error}
          onRetry={stats.reload}
          items={[
            {
              label: 'Saldo disponible',
              value: formatearMoneda(stats.data?.saldoDisponible ?? 0),
              icon: 'wallet',
              tone: 'mint',
              detail: 'Cuentas activas',
            },
            {
              label: 'Por cobrar',
              value: formatearMoneda(stats.data?.porCobrar ?? 0),
              icon: 'incoming',
              tone: 'violet',
              detail: 'Trabajos sin anular',
            },
            {
              label: 'Ingresos netos del mes',
              value: formatearMoneda(stats.data?.ingresosNetosMes ?? 0),
              icon: 'chart',
              tone: 'green',
              detail: 'Abonos y reversiones registrados',
            },
            {
              label: 'Gastos del mes',
              value: formatearMoneda(stats.data?.gastosMes ?? 0),
              icon: 'outgoing',
              tone: 'amber',
              detail: 'Movimientos de gasto registrados',
            },
          ]}
        />
        <p className="summary-note">
          Los importes se calculan en el servidor. El saldo inicial de las cuentas no se cuenta como
          ingreso.
        </p>
      </section>

      <div className="dashboard-lower-grid">
        <section className="modules-panel" aria-labelledby="modules-title">
          <div className="section-heading">
            <h2 id="modules-title">Tu negocio, paso a paso</h2>
            <span className="muted-label">Módulos</span>
          </div>
          <div className="module-list">
            {modules.map((module) => (
              <div className="module-row" key={module.name}>
                <span className="module-icon">
                  <Icon name={module.icon} size={21} />
                </span>
                <div>
                  <h3>{module.name}</h3>
                  <p>{module.description}</p>
                </div>
                {module.path ? (
                  <Link className="module-link" to={module.path}>
                    Abrir <Icon name="arrow" size={13} />
                  </Link>
                ) : (
                  <span className="module-state">En preparación</span>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="account-panel" id="mi-cuenta" aria-labelledby="account-title">
          <div className="section-heading">
            <h2 id="account-title">Mi cuenta</h2>
            <Icon name="shield" size={20} />
          </div>
          <div className="account-person">
            <span className="profile-avatar large">{initials}</span>
            <h3>{user.nombreCompleto}</h3>
            <p>{user.correo}</p>
            <span className="role-badge">{user.rol === 'Admin' ? 'Administrador' : user.rol}</span>
          </div>
          <div className="account-status">
            <span className="status-check">
              <Icon name="check" size={14} />
            </span>
            <span>Cuenta activa</span>
          </div>
          <button className="refresh-button" onClick={handleRefresh} disabled={isRefreshing}>
            <Icon name="refresh" size={16} className={isRefreshing ? 'spinning' : ''} />
            {isRefreshing ? 'Actualizando…' : 'Actualizar mi cuenta'}
          </button>
          {feedback && (
            <p
              className={`account-feedback ${hasError ? 'is-error' : ''}`}
              role={hasError ? 'alert' : 'status'}
            >
              {feedback}
            </p>
          )}
        </section>
      </div>
      <footer className="dashboard-footer">
        <span>Easy Finanzas</span>
        <span>Un día a la vez. Cada cuenta en orden.</span>
      </footer>
    </main>
  )
}
