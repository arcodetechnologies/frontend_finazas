import { useAuth } from '../features/auth/hooks/useAuth'
import { useCuentasFinancieras } from '../features/finanzas/hooks/useCuentasFinancieras'
import { useDirectorioFinanciero } from '../features/finanzas/hooks/useDirectorioFinanciero'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { isTransferencia } from '../features/tesoreria/types'
import { useTransferenciaEditor } from '../features/tesoreria/hooks/useTransferenciaEditor'
import { TransferenciasDirectory } from '../features/tesoreria/components/TransferenciasDirectory'
import { TransferenciaDialog } from '../features/tesoreria/components/TransferenciaDialog'

export function TransferenciasPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const isAdmin = session?.user.rol === 'Admin'
  const cuentas = useCuentasFinancieras(token)
  const directory = useDirectorioFinanciero(token, '/transferencias', isTransferencia)
  const editor = useTransferenciaEditor(token, directory, cuentas.reload)

  return (
    <PaginaFinanciera
      title="Transferencias"
      description="Traslada fondos entre cuentas y corrige cualquier movimiento sin perder el historial."
      newLabel="Nueva transferencia"
      onNew={editor.newTransferencia}
      notice={editor.feedback}
    >
      <TransferenciasDirectory editor={editor} isAdmin={isAdmin} />
      <TransferenciaDialog editor={editor} token={token} isAdmin={isAdmin} />
    </PaginaFinanciera>
  )
}
