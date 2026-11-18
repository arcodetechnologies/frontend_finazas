import type { useCuentasFinancieras } from '../hooks/useCuentasFinancieras'
export function CuentasStatus({ remote }: { remote: ReturnType<typeof useCuentasFinancieras> }) {
  if (remote.isLoading) return <p role="status">Cargando cuentas…</p>
  if (remote.error)
    return (
      <div role="alert">
        <p>{remote.error}</p>
        <button type="button" className="button-secondary" onClick={remote.reload}>
          Reintentar cuentas
        </button>
      </div>
    )
  if (!remote.data?.some((c) => c.activa))
    return (
      <p className="gestion-hint">Crea o activa una cuenta en Cuentas y cajas para continuar.</p>
    )
  return null
}
