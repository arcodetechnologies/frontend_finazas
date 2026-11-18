export interface Pagina<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
  totalVigente: number
  totales: Record<string, number> | null
}
export interface FiltrosFinancieros {
  search: string
  estado: string
  categoria: string
  cuentaId: string
  fechaDesde: string
  fechaHasta: string
  page: number
}
export const filtrosIniciales: FiltrosFinancieros = {
  search: '',
  estado: '',
  categoria: '',
  cuentaId: '',
  fechaDesde: '',
  fechaHasta: '',
  page: 1,
}
export function objeto(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
export function registro(
  value: unknown,
  strings: string[],
  numbers: string[] = [],
): value is Record<string, unknown> {
  return (
    objeto(value) &&
    strings.every((key) => typeof value[key] === 'string') &&
    numbers.every((key) => typeof value[key] === 'number' && Number.isFinite(value[key]))
  )
}
export function paginaValida<T>(
  value: unknown,
  guard: (row: unknown) => row is T,
): value is Pagina<T> {
  return (
    objeto(value) &&
    Array.isArray(value.items) &&
    value.items.every(guard) &&
    ['page', 'pageSize', 'totalCount', 'totalVigente'].every(
      (key) => typeof value[key] === 'number' && Number.isFinite(value[key]),
    ) &&
    (value.totales == null ||
      (objeto(value.totales) &&
        Object.values(value.totales).every((x) => typeof x === 'number' && Number.isFinite(x))))
  )
}
export function parametros(filtros: Partial<FiltrosFinancieros>): string {
  const query = new URLSearchParams()
  Object.entries(filtros).forEach(([key, value]) => {
    if (value !== '') query.set(key, String(value))
  })
  return query.toString()
}
