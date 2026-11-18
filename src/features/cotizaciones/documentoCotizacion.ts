import { descomponerHoras } from '../trabajos/types'
import type { Cotizacion, ItemCotizacion } from './types'

export function referenciaCotizacion(cotizacion: Pick<Cotizacion, 'id' | 'fecha'>) {
  return `COT-${cotizacion.fecha.replaceAll('-', '')}-${cotizacion.id.replaceAll('-', '').slice(0, 8).toUpperCase()}`
}

export function minutosCotizados(cantidadHoras: number) {
  const { horas, minutos } = descomponerHoras(cantidadHoras)
  return horas * 60 + minutos
}

export function duracionCotizada(minutos: number) {
  return `${Math.floor(minutos / 60).toLocaleString('es-CR')} h ${String(minutos % 60).padStart(2, '0')} min`
}

export function resumirServicios(items: ItemCotizacion[]) {
  const servicios = new Map<string, { equipo: string; minutos: number; monto: number }>()
  for (const item of items) {
    const servicio = servicios.get(item.equipo) ?? { equipo: item.equipo, minutos: 0, monto: 0 }
    servicio.minutos += minutosCotizados(item.cantidadHoras)
    servicio.monto += Math.round(item.monto * 100)
    servicios.set(item.equipo, servicio)
  }
  return [...servicios.values()]
    .sort((a, b) => a.equipo.localeCompare(b.equipo))
    .map((servicio) => ({ ...servicio, monto: servicio.monto / 100 }))
}
