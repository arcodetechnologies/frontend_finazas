import { useAuth } from '../features/auth/hooks/useAuth'
import { useCuentasFinancieras } from '../features/finanzas/hooks/useCuentasFinancieras'
import { useDirectorioFinanciero } from '../features/finanzas/hooks/useDirectorioFinanciero'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { isPrestamo } from '../features/prestamos/types'
import { usePrestamoEditor } from '../features/prestamos/hooks/usePrestamoEditor'
import { PrestamosDirectory } from '../features/prestamos/components/PrestamosDirectory'
import { PrestamoDialog } from '../features/prestamos/components/PrestamoDialog'

export function PrestamosPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const isAdmin = session?.user.rol === 'Admin'
  const cuentas = useCuentasFinancieras(token)
  const directory = useDirectorioFinanciero(token, '/prestamos', isPrestamo)
  const editor = usePrestamoEditor(token, directory, cuentas.reload)

  return (
    <PaginaFinanciera
      title="Préstamos"
      description="Presta desde una cuenta, registra abonos y lleva el saldo pendiente de cada destinatario."
      newLabel="Nuevo préstamo"
      onNew={editor.newPrestamo}
      notice={editor.feedback}
    >
      <PrestamosDirectory editor={editor} isAdmin={isAdmin} />
      <PrestamoDialog editor={editor} token={token} isAdmin={isAdmin} />
    </PaginaFinanciera>
  )
}
