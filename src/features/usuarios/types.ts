import { registro, objeto } from '../finanzas/types'
export interface Usuario {
  id: string
  nombreCompleto: string
  email: string
  rolId: string
  rol: string
  activo: boolean
  fechaCreacion: string
}
export interface Rol {
  id: string
  nombre: string
  descripcion: string | null
}
export const isUsuario = (v: unknown): v is Usuario =>
  registro(v, ['id', 'nombreCompleto', 'email', 'rolId', 'rol', 'fechaCreacion']) &&
  objeto(v) &&
  typeof v.activo === 'boolean'
export const isRol = (v: unknown): v is Rol => registro(v, ['id', 'nombre'])
