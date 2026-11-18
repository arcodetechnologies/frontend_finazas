import { apiRequest } from '../../../shared/api/httpClient'

export interface EstadisticasTrabajos {
  totalTrabajos: number
  conSaldo: number
  pagados: number
  pendientes: number
  parciales: number
  anulados: number
  facturado: number
  cobrado: number
  porCobrar: number
}
export interface ResumenFinanciero {
  saldoEfectivo: number
  saldoBcr: number
  saldoBac: number
  saldoMutual: number
  totalCuentas: number
  totalFacturado: number
  prestamosPorCobrar: number
  porCobrarTotal: number

  saldoDisponible: number
  porCobrar: number
  ingresosNetosMes: number
  gastosMes: number
  periodoDesde: string
  periodoHasta: string
  deudasPorPagar: number
  pagosDeudasMes: number
  actualizadoEn: string
}
function numericObject(value: unknown, keys: string[]): value is Record<string, number> {
  return (
    typeof value === 'object' &&
    value !== null &&
    keys.every(
      (k) =>
        typeof (value as Record<string, unknown>)[k] === 'number' &&
        Number.isFinite((value as Record<string, number>)[k]),
    )
  )
}
export async function obtenerEstadisticasTrabajos(
  token: string,
  filter: { search: string; estado: string; tipoServicio: string },
  signal?: AbortSignal,
): Promise<EstadisticasTrabajos> {
  const params = new URLSearchParams()
  if (filter.search.trim()) params.set('search', filter.search.trim())
  if (filter.estado !== 'todos') params.set('estado', filter.estado)
  if (filter.tipoServicio !== 'todos') params.set('tipoServicio', filter.tipoServicio)
  const body = await apiRequest(`/estadisticas/trabajos?${params}`, { accessToken: token, signal })
  if (
    !numericObject(body, [
      'totalTrabajos',
      'conSaldo',
      'pagados',
      'pendientes',
      'parciales',
      'anulados',
      'facturado',
      'cobrado',
      'porCobrar',
    ])
  )
    throw new Error('No se pudieron leer los indicadores de trabajos.')
  return body as unknown as EstadisticasTrabajos
}
export async function obtenerResumen(
  token: string,
  signal?: AbortSignal,
): Promise<ResumenFinanciero> {
  const body = await apiRequest('/estadisticas/resumen', { accessToken: token, signal })
  if (
    !numericObject(body, [
      'saldoEfectivo',
      'saldoBcr',
      'saldoBac',
      'saldoMutual',
      'totalCuentas',
      'totalFacturado',
      'prestamosPorCobrar',
      'porCobrarTotal',
      'saldoDisponible',
      'porCobrar',
      'ingresosNetosMes',
      'gastosMes',
      'deudasPorPagar',
      'pagosDeudasMes',
    ]) ||
    !['periodoDesde', 'periodoHasta', 'actualizadoEn'].every(
      (k) => typeof (body as Record<string, unknown>)[k] === 'string',
    )
  )
    throw new Error('No se pudo leer el resumen financiero.')
  return body as unknown as ResumenFinanciero
}
