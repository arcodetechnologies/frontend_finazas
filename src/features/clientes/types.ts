export interface Cliente {
  id: string
  nombreCompleto: string
  telefono: string
  correo: string | null
  direccion: string | null
  notas: string | null
  activo: boolean
}

export interface GuardarCliente {
  nombreCompleto: string
  telefono: string
  correo: string | null
  direccion: string | null
  notas: string | null
}

export interface ClientesPage {
  items: Cliente[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

export function isCliente(value: unknown): value is Cliente {
  if (typeof value !== 'object' || value === null) return false
  const cliente = value as Record<string, unknown>
  return (
    ['id', 'nombreCompleto', 'telefono'].every((field) => typeof cliente[field] === 'string') &&
    ['correo', 'direccion', 'notas'].every(
      (field) => cliente[field] === null || typeof cliente[field] === 'string',
    ) &&
    typeof cliente.activo === 'boolean'
  )
}

export function isClientesPage(value: unknown): value is ClientesPage {
  if (typeof value !== 'object' || value === null) return false
  const page = value as Record<string, unknown>
  return (
    Array.isArray(page.items) &&
    page.items.every(isCliente) &&
    ['page', 'pageSize', 'totalCount', 'totalPages'].every(
      (field) => typeof page[field] === 'number',
    )
  )
}
