import type { IconName } from '../shared/ui/Icon'
export interface NavigationItem {
  path: string
  label: string
  icon: IconName
  admin?: boolean
}
export const navigationGroups: { label: string; items: NavigationItem[] }[] = [
  { label: 'GENERAL', items: [{ path: '/dashboard', label: 'Inicio', icon: 'home' }] },
  {
    label: 'GESTIÓN DEL NEGOCIO',
    items: [
      { path: '/clientes', label: 'Clientes', icon: 'users', admin: true },
      { path: '/trabajos', label: 'Trabajos', icon: 'briefcase', admin: true },
      { path: '/abonos', label: 'Abonos', icon: 'incoming', admin: true },
      { path: '/cuentas', label: 'Cuentas y cajas', icon: 'wallet', admin: true },
      { path: '/cotizaciones', label: 'Cotizaciones', icon: 'briefcase', admin: true },
    ],
  },
  {
    label: 'FINANZAS',
    items: [
      { path: '/gastos', label: 'Gastos', icon: 'outgoing', admin: true },
      { path: '/transferencias', label: 'Transferencias', icon: 'refresh', admin: true },
      { path: '/transacciones', label: 'Transacciones', icon: 'coins', admin: true },
      { path: '/deudas', label: 'Deudas por pagar', icon: 'hourglass', admin: true },
      { path: '/prestamos', label: 'Préstamos', icon: 'users', admin: true },
      { path: '/tarjetas', label: 'Tarjetas', icon: 'wallet', admin: true },
      { path: '/sobres', label: 'Sobres', icon: 'wallet', admin: true },
    ],
  },
  {
    label: 'CONSULTAS',
    items: [
      { path: '/reportes', label: 'Reportes', icon: 'chart', admin: true },
      { path: '/actividad-economica', label: 'Actividad económica', icon: 'chart', admin: true },
      { path: '/usuarios', label: 'Usuarios y roles', icon: 'shield', admin: true },
    ],
  },
]
export const navigationItems = navigationGroups.flatMap((group) => group.items)
