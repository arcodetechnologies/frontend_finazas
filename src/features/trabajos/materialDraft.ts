import type { MaterialTrabajo } from './types'

export interface MaterialDraft {
  key: string
  nombre: string
  cantidad: string
  precio: string | null
}
export function crearMaterialDraft(material?: MaterialTrabajo): MaterialDraft {
  return {
    key: crypto.randomUUID(),
    nombre: material?.nombre ?? '',
    cantidad: material ? String(material.cantidad) : '',
    precio: material ? String(material.precioUnitario) : '',
  }
}
