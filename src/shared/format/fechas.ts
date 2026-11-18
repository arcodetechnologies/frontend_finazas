const timeZone = 'America/Costa_Rica'
const fecha = new Intl.DateTimeFormat('es-CR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone,
})
const fechaHora = new Intl.DateTimeFormat('es-CR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone,
})
const fechaIso = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone,
})

export function formatearFecha(value: string) {
  const date = new Date(`${value}T12:00:00Z`)
  return Number.isNaN(date.getTime()) ? value : fecha.format(date)
}
export function formatearFechaHora(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : fechaHora.format(date)
}
export function fechaHoyCostaRica() {
  return fechaIso.format(new Date())
}
