import { ActionButton } from '../shared/ui/ActionButton'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useCuentasDirectory } from '../features/cuentas/hooks/useCuentasDirectory'
import { useCuentaEditor } from '../features/cuentas/hooks/useCuentaEditor'
import { CuentaDialog } from '../features/cuentas/components/CuentaDialog'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { DirectorioFinanciero } from '../features/finanzas/components/DirectorioFinanciero'
import { formatearMoneda } from '../features/trabajos/types'

export function CuentasPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const isAdmin = session?.user.rol === 'Admin'
  const directory = useCuentasDirectory(token)
  const editor = useCuentaEditor(token, directory, () => {})

  return (
    <PaginaFinanciera
      title="Cuentas y cajas"
      description="Conoce el saldo y el historial de cada medio de pago."
      newLabel="Nueva cuenta"
      onNew={isAdmin ? editor.newCuenta : undefined}
      notice={editor.feedback}
    >
      <DirectorioFinanciero
        directory={directory}
        estados={['Activa', 'Inactiva']}
        selectedId={editor.selected?.id}
        onSelect={editor.selectCuenta}
        onEdit={isAdmin ? editor.editCuenta : undefined}
        disabled={editor.isBusy}
        resumen="Saldo de cuentas activas"
        ariaLabel="Directorio de cuentas"
        columns={[
          { label: 'Cuenta', kind: 'primary', value: (r) => <strong>{r.nombreCuenta}</strong> },
          { label: 'Grupo', value: (r) => r.tipoCuenta ?? 'Sin clasificar' },
          { label: 'Estado', kind: 'status', value: (r) => (r.activa ? 'Activa' : 'Inactiva') },
          { label: 'Saldo', kind: 'money', value: (r) => formatearMoneda(r.saldoActual) },
        ]}
        acciones={(r) =>
          isAdmin ? (
            <ActionButton
              icon="power"
              tone={r.activa ? 'warning' : 'positive'}

              type="button"
              aria-label={`${r.activa ? 'Desactivar' : 'Activar'} cuenta ${r.nombreCuenta}`}
              aria-haspopup="dialog"
              disabled={editor.isBusy}
              onClick={() => editor.requestEstado(r)}
            >
              {r.activa ? 'Desactivar cuenta' : 'Activar cuenta'}
            </ActionButton>
          ) : null
        }
      />
      <CuentaDialog editor={editor} token={token} isAdmin={isAdmin} />
    </PaginaFinanciera>
  )
}
