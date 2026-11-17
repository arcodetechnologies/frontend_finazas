import { NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { Icon } from '../../shared/ui/Icon'
import './AppLayout.css'
import './WorkspaceTheme.css'

export function AppLayout() {
  const { session, signOut } = useAuth()
  const { pathname } = useLocation()
  if (!session) return null
  const { user } = session
  const initials = user.nombreCompleto
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')

  return (
    <div className="dashboard-layout">
      <a className="skip-link" href="#main-content">
        Ir al contenido
      </a>
      <aside className="sidebar" aria-label="Navegación principal">
        <NavLink className="dashboard-brand" to="/dashboard">
          <span className="dashboard-brand-mark">
            <Icon name="chart" size={27} />
          </span>
          <span>
            Easy Finanzas<small>Tu negocio, en orden.</small>
          </span>
        </NavLink>
        <div className="workspace-label">ESPACIO DE TRABAJO</div>
        <nav className="sidebar-nav">
          <NavLink
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            to="/dashboard"
          >
            <Icon name="home" />
            <span>Inicio</span>
          </NavLink>
          <p className="nav-section-label">GESTIÓN DEL NEGOCIO</p>
          <NavLink
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            to="/clientes"
          >
            <Icon name="users" />
            <span>Clientes</span>
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            to="/trabajos"
          >
            <Icon name="briefcase" />
            <span>Trabajos</span>
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            to="/abonos"
          >
            <Icon name="incoming" />
            <span>Abonos</span>
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            to="/cuentas"
          >
            <Icon name="wallet" />
            <span>Cuentas y cajas</span>
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <Icon name="shield" size={18} />
            <p>
              Un espacio para cuidar
              <br />
              las finanzas de tu negocio.
            </p>
          </div>
          <button className="nav-item logout-button" onClick={() => signOut()}>
            <Icon name="logout" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>
      <div className="dashboard-body">
        <header className="dashboard-topbar">
          <div className="breadcrumb">
            Mi negocio <span>/</span>
            <strong>
              {pathname === '/clientes'
                ? 'Clientes'
                : pathname === '/trabajos'
                  ? 'Trabajos'
                  : pathname === '/abonos'
                    ? 'Abonos'
                    : pathname === '/cuentas'
                      ? 'Cuentas y cajas'
                      : 'Inicio'}
            </strong>
          </div>
          <NavLink className="profile-link" to="/dashboard">
            <span className="profile-avatar">{initials}</span>
            <span>
              {user.nombreCompleto}
              <small>{user.rol === 'Admin' ? 'Administración' : 'Usuario'}</small>
            </span>
          </NavLink>
        </header>
        <nav className="mobile-navigation" aria-label="Navegación móvil">
          <NavLink to="/abonos">
            <Icon name="incoming" size={16} />
            Abonos
          </NavLink>
          <NavLink to="/cuentas">
            <Icon name="wallet" size={16} />
            Cuentas y cajas
          </NavLink>
          <NavLink to="/dashboard">
            <Icon name="home" size={16} />
            Inicio
          </NavLink>
          <NavLink to="/clientes">
            <Icon name="users" size={16} />
            Clientes
          </NavLink>
          <NavLink to="/trabajos">
            <Icon name="briefcase" size={16} />
            Trabajos
          </NavLink>
        </nav>
        <Outlet />
      </div>
    </div>
  )
}
