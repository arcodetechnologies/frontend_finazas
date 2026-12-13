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
      { path: '/clientes', label: 'Clientes', icon: 'users' },
      { path: '/trabajos', label: 'Trabajos', icon: 'briefcase' },
      { path: '/abonos', label: 'Abonos', icon: 'incoming' },
      { path: '/cuentas', label: 'Cuentas y cajas', icon: 'wallet' },
      { path: '/cotizaciones', label: 'Cotizaciones', icon: 'briefcase' },
    ],
  },
  {
    label: 'FINANZAS',
    items: [
      { path: '/gastos', label: 'Gastos', icon: 'outgoing' },
      { path: '/transferencias', label: 'Transferencias', icon: 'refresh' },
      { path: '/transacciones', label: 'Transacciones', icon: 'coins' },
      { path: '/deudas', label: 'Deudas por pagar', icon: 'hourglass' },
      { path: '/prestamos', label: 'Préstamos', icon: 'users' },
      { path: '/tarjetas', label: 'Tarjetas', icon: 'wallet' },
      { path: '/sobres', label: 'Sobres', icon: 'wallet', admin: true },
    ],
  },
  {
    label: 'CONSULTAS',
    items: [
      { path: '/reportes', label: 'Reportes', icon: 'chart' },
      { path: '/actividad-economica', label: 'Actividad económica', icon: 'chart' },
      { path: '/usuarios', label: 'Usuarios y roles', icon: 'shield', admin: true },
    ],
  },
]
export const navigationItems = navigationGroups.flatMap((group) => group.items)
