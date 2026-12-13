import { apiRequest } from '../../../shared/api/httpClient'
import { parametrosFiltroTrabajos, type FiltrosTrabajos } from '../../trabajos/api/filtrosTrabajos'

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
  totalFacturadoSinIva: number
  saldoPendienteTarjetaMutual: number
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
  ivaPorPagar: number
  loQueTengoSinIva: number
  ivaResetAt: string | null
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
  filter: FiltrosTrabajos,
  signal?: AbortSignal,
): Promise<EstadisticasTrabajos> {
  const params = parametrosFiltroTrabajos(filter)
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
  return leerResumen(body)
}

function leerResumen(body: unknown): ResumenFinanciero {
  if (
    !numericObject(body, [
      'saldoEfectivo',
      'saldoBcr',
      'saldoBac',
      'saldoMutual',
      'totalCuentas',
      'totalFacturado',
      'totalFacturadoSinIva',
      'saldoPendienteTarjetaMutual',
      'prestamosPorCobrar',
      'porCobrarTotal',
      'saldoDisponible',
      'porCobrar',
      'ingresosNetosMes',
      'gastosMes',
      'deudasPorPagar',
      'pagosDeudasMes',
      'ivaPorPagar',
      'loQueTengoSinIva',
    ]) ||
    !['periodoDesde', 'periodoHasta', 'actualizadoEn'].every(
      (k) => typeof (body as Record<string, unknown>)[k] === 'string',
    ) ||
    !(
      'ivaResetAt' in body &&
      (body.ivaResetAt === null ||
        (typeof body.ivaResetAt === 'string' && Number.isFinite(Date.parse(body.ivaResetAt))))
    )
  )
    throw new Error('No se pudo leer el resumen financiero.')
  return body as unknown as ResumenFinanciero
}

export async function reiniciarContadorIva(
  token: string,
  ivaResetAtAnterior: string | null,
  confirmacion: string,
): Promise<ResumenFinanciero> {
  return leerResumen(
    await apiRequest('/estadisticas/iva/reiniciar', {
      accessToken: token,
      method: 'POST',
      body: { ivaResetAtAnterior, confirmacion },
    }),
  )
}
