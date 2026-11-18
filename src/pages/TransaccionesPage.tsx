import { useAuth } from '../features/auth/hooks/useAuth'
import { useDirectorioFinanciero } from '../features/finanzas/hooks/useDirectorioFinanciero'
import { useCuentasFinancieras } from '../features/finanzas/hooks/useCuentasFinancieras'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { DirectorioFinanciero } from '../features/finanzas/components/DirectorioFinanciero'
import { isTransaccion } from '../features/tesoreria/types'
import { formatearMoneda } from '../features/trabajos/types'
import { StatCards } from '../shared/ui/StatCards'
const tipos = [
  'Abono',
  'Gasto',
  'TransferenciaEntrada',
  'TransferenciaSalida',
  'AjusteEntrada',
  'AjusteSalida',
]
export function TransaccionesPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const directory = useDirectorioFinanciero(token, '/transacciones', isTransaccion)
  const cuentas = useCuentasFinancieras(token)
  return (
    <PaginaFinanciera
      title="Transacciones"
      description="Libro de movimientos de todas las cuentas, con su saldo después de cada operación."
    >
      <StatCards
        label="Movimientos del filtro"
        isLoading={directory.isLoading}
        error={directory.error}
        onRetry={directory.reload}
        items={[
          {
            label: 'Entradas',
            value: formatearMoneda(directory.data?.totales?.entradas ?? 0),
            icon: 'incoming',
            tone: 'green',
          },
          {
            label: 'Salidas',
            value: formatearMoneda(directory.data?.totales?.salidas ?? 0),
            icon: 'outgoing',
            tone: 'amber',
          },
        ]}
      />
      <DirectorioFinanciero
        directory={directory}
        categorias={tipos.map((value) => ({
          value,
          label: value.replace(/([a-z])([A-Z])/g, '$1 $2'),
        }))}
        resumen="Variación de las cuentas en el filtro"
        filtrosExtra={
          <select
            aria-label="Filtrar por cuenta"
            value={directory.filtros.cuentaId}
            onChange={(e) => directory.filtrar('cuentaId', e.target.value)}
          >
            <option value="">Todas las cuentas</option>
            {cuentas.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombreCuenta}
              </option>
            ))}
          </select>
        }
        columns={[
          {
            label: 'Fecha de registro',
            value: (r) =>
              new Intl.DateTimeFormat('es-CR', {
                dateStyle: 'short',
                timeStyle: 'short',
                timeZone: 'America/Costa_Rica',
              }).format(new Date(r.fechaMovimiento)),
          },
          { label: 'Cuenta', kind: 'primary', value: (r) => r.nombreCuenta },
          {
            label: 'Movimiento',
            value: (r) => (
              <>
                {r.tipo.replace(/([a-z])([A-Z])/g, '$1 $2')}
                <small>{r.descripcion}</small>
              </>
            ),
          },
          {
            label: 'Monto',
            kind: 'money',
            value: (r) => (
              <span className={r.monto < 0 ? 'gestion-amount-out' : 'gestion-amount-in'}>
                {formatearMoneda(r.monto)}
              </span>
            ),
          },
          { label: 'Saldo resultante', value: (r) => formatearMoneda(r.saldoResultante) },
          { label: 'Origen', value: (r) => r.referenciaTipo },
        ]}
      />
      <p className="gestion-hint">
        Las transferencias y sus reversiones aparecen en ambas cuentas. Las aperturas y los
        traslados se excluyen de los ingresos y gastos del negocio.
      </p>
    </PaginaFinanciera>
  )
}
