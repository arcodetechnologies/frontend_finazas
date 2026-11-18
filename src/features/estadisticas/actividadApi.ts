import { apiRequest } from '../../shared/api/httpClient'
import { objeto, registro } from '../finanzas/types'
export interface ActividadEconomica {
  fechaDesde: string
  fechaHasta: string
  ingresos: number
  gastos: number
  pagosDeudas: number
  flujoNeto: number
  deudasPorPagar: number
  prestamosActivos: number
  consumosTarjetas: number
  cuentas: { id: string; nombreCuenta: string; saldoActual: number; activa: boolean }[]
  dias: { fecha: string; ingresos: number; gastos: number; pagosDeudas: number }[]
}
export async function obtenerActividad(
  token: string,
  desde: string,
  hasta: string,
  signal?: AbortSignal,
): Promise<ActividadEconomica> {
  const params = new URLSearchParams()
  if (desde) params.set('fechaDesde', desde)
  if (hasta) params.set('fechaHasta', hasta)
  const body = await apiRequest(`/actividad-economica?${params}`, { accessToken: token, signal })
  if (
    !registro(
      body,
      ['fechaDesde', 'fechaHasta'],
      [
        'ingresos',
        'gastos',
        'pagosDeudas',
        'flujoNeto',
        'deudasPorPagar',
        'prestamosActivos',
        'consumosTarjetas',
      ],
    ) ||
    !objeto(body) ||
    !Array.isArray(body.cuentas) ||
    !body.cuentas.every(
      (x) => registro(x, ['id', 'nombreCuenta'], ['saldoActual']) && typeof x.activa === 'boolean',
    ) ||
    !Array.isArray(body.dias) ||
    !body.dias.every((x) => registro(x, ['fecha'], ['ingresos', 'gastos', 'pagosDeudas']))
  )
    throw new Error('No se pudo leer la actividad económica.')
  return body as unknown as ActividadEconomica
}
