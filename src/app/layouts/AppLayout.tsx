import { NavLink, Outlet, useLocation } from 'react-router'
import { useEffect, useRef } from 'react'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { Icon } from '../../shared/ui/Icon'
import { navigationGroups, navigationItems } from '../navigation'
import './AppLayout.css'
import './WorkspaceTheme.css'
import '../../shared/ui/TableLayout.css'

export function AppLayout() {
  const { session, signOut } = useAuth()
  const { pathname } = useLocation()
  const mobileMenu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (mobileMenu.current) mobileMenu.current.open = false
  }, [pathname])
  if (!session) return null
  const { user } = session
  const visibleItems = navigationItems.filter((item) => !item.admin || user.rol === 'Admin')
  const visibleGroups = navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => visibleItems.includes(item)),
    }))
    .filter((group) => group.items.length > 0)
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
        <nav className="sidebar-nav">
          {visibleGroups.map((group) => (
            <div key={group.label}>
              <p className="nav-section-label">{group.label}</p>
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  to={item.path}
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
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
              {navigationItems.find((item) => item.path === pathname)?.label ?? 'Inicio'}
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
          {visibleItems
            .filter((item) =>
              ['/dashboard', '/clientes', '/trabajos', '/abonos', '/cuentas'].includes(item.path),
            )
            .map((item) => (
              <NavLink key={item.path} to={item.path}>
                <Icon name={item.icon} size={16} />
                {item.label}
              </NavLink>
            ))}
          {visibleItems.some(
            (item) =>
              !['/dashboard', '/clientes', '/trabajos', '/abonos', '/cuentas'].includes(item.path),
          ) && (
            <details className="mobile-more" ref={mobileMenu}>
              <summary>Más secciones</summary>
              <div>
                {visibleItems
                  .filter(
                    (item) =>
                      !['/dashboard', '/clientes', '/trabajos', '/abonos', '/cuentas'].includes(
                        item.path,
                      ),
                  )
                  .map((item) => (
                    <NavLink key={item.path} to={item.path}>
                      <Icon name={item.icon} size={16} />
                      {item.label}
                    </NavLink>
                  ))}
              </div>
            </details>
          )}
        </nav>
        <Outlet />
      </div>
    </div>
  )
}
