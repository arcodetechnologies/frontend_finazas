export interface FiltrosTrabajos {
  search: string
  estado: string
  tipoServicio: string
  clienteId?: string
  fechaDesde?: string
  fechaHasta?: string
}

export function parametrosFiltroTrabajos(filter: FiltrosTrabajos): URLSearchParams {
  const params = new URLSearchParams()
  if (filter.search.trim()) params.set('search', filter.search.trim())
  if (filter.estado !== 'todos') params.set('estado', filter.estado)
  if (filter.tipoServicio !== 'todos') params.set('tipoServicio', filter.tipoServicio)
  if (filter.clienteId) params.set('clienteId', filter.clienteId)
  if (filter.fechaDesde) params.set('fechaDesde', filter.fechaDesde)
  if (filter.fechaHasta) params.set('fechaHasta', filter.fechaHasta)
  return params
}
