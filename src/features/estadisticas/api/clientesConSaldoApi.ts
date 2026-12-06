import { apiRequest } from '../../../shared/api/httpClient'

export interface ClienteConSaldo {
  clienteId: string
  nombreCliente: string
  totalPendiente: number
}
export interface ClientesConSaldoPage {
  items: ClienteConSaldo[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

function isClientesConSaldoPage(value: unknown): value is ClientesConSaldoPage {
  if (typeof value !== 'object' || value === null) return false
  const page = value as Partial<ClientesConSaldoPage>
  return (
    Number.isInteger(page.page) &&
    (page.page ?? 0) > 0 &&
    page.pageSize === 10 &&
    Number.isInteger(page.totalCount) &&
    (page.totalCount ?? -1) >= 0 &&
    Number.isInteger(page.totalPages) &&
    page.totalPages === Math.ceil((page.totalCount ?? 0) / 10) &&
    Array.isArray(page.items) &&
    page.items.length <= 10 &&
    page.items.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.clienteId === 'string' &&
        typeof item.nombreCliente === 'string' &&
        typeof item.totalPendiente === 'number' &&
        Number.isFinite(item.totalPendiente) &&
        item.totalPendiente > 0,
    )
  )
}

export async function obtenerClientesConSaldo(
  token: string,
  page: number,
  signal?: AbortSignal,
): Promise<ClientesConSaldoPage> {
  const body = await apiRequest(`/estadisticas/clientes-con-saldo?page=${page}`, {
    accessToken: token,
    signal,
  })
  if (!isClientesConSaldoPage(body))
    throw new Error('No se pudieron leer los saldos pendientes de los clientes.')
  return body
}
