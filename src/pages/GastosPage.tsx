import { useAuth } from '../features/auth/hooks/useAuth'
import { useDirectorioFinanciero } from '../features/finanzas/hooks/useDirectorioFinanciero'
import { useCuentasFinancieras } from '../features/finanzas/hooks/useCuentasFinancieras'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { isGasto } from '../features/tesoreria/types'
import { useGastoEditor } from '../features/tesoreria/hooks/useGastoEditor'
import { GastosDirectory } from '../features/tesoreria/components/GastosDirectory'
import { GastoDialog } from '../features/tesoreria/components/GastoDialog'

export function GastosPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const isAdmin = session?.user.rol === 'Admin'
  const cuentas = useCuentasFinancieras(token)
  const directory = useDirectorioFinanciero(token, '/gastos', isGasto)
  const editor = useGastoEditor(token, directory, cuentas.reload)

  return (
    <PaginaFinanciera
      title="Gastos"
      description="Registra las salidas, clasifícalas y corrige cualquier movimiento sin borrar el historial."
      newLabel="Nuevo gasto"
      onNew={editor.newGasto}
      notice={editor.feedback}
    >
      <GastosDirectory editor={editor} isAdmin={isAdmin} />
      <GastoDialog editor={editor} token={token} isAdmin={isAdmin} />
    </PaginaFinanciera>
  )
}
