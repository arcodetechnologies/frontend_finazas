import { ActionButton } from '../shared/ui/ActionButton'
import { useAuth } from '../features/auth/hooks/useAuth'
import { isDeuda } from '../features/deudas/types'
import { useDeudaEditor } from '../features/deudas/hooks/useDeudaEditor'
import { DeudaDialog } from '../features/deudas/components/DeudaDialog'
import { useDirectorioFinanciero } from '../features/finanzas/hooks/useDirectorioFinanciero'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { DirectorioFinanciero } from '../features/finanzas/components/DirectorioFinanciero'
import { formatearFecha } from '../shared/format/fechas'
import { formatearMoneda } from '../shared/format/colones'

export function DeudasPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const isAdmin = session?.user.rol === 'Admin'
  const directory = useDirectorioFinanciero(token, '/deudas', isDeuda)
  const editor = useDeudaEditor(token, directory, () => {})

  return (
    <PaginaFinanciera
      title="Deudas por pagar"
      description="Controla tus compromisos con proveedores y bancos y registra cada pago."
      newLabel="Nueva deuda"
      onNew={editor.newDeuda}
      notice={editor.feedback}
    >
      <DirectorioFinanciero
        directory={directory}
        estados={['Pendiente', 'Parcial', 'Pagado', 'Anulado']}
        selectedId={editor.selected?.id}
        onSelect={editor.selectDeuda}
        onEdit={undefined}
        disabled={editor.isBusy}
        resumen="Saldo pendiente del filtro"
        ariaLabel="Directorio de deudas"
        columns={[
          { label: 'Fecha', kind: 'date', value: (r) => formatearFecha(r.fechaDeuda) },
          {
            label: 'Acreedor',
            kind: 'primary',
            value: (r) => (
              <>
                {r.acreedor}
                <small>{r.descripcion}</small>
              </>
            ),
          },
          { label: 'Total', kind: 'money', value: (r) => formatearMoneda(r.montoTotal) },
          { label: 'Pendiente', kind: 'money', value: (r) => formatearMoneda(r.saldoPendiente) },
          { label: 'Estado', kind: 'status', value: (r) => r.estado },
        ]}
        acciones={(r) => (
          <>
            <ActionButton
              icon="outgoing"
              tone="positive"
              aria-label={`Registrar pago de deuda ${r.id}`}
              aria-haspopup="dialog"
              disabled={editor.isBusy || r.estado === 'Anulado' || r.saldoPendiente <= 0}
              title={
                r.estado === 'Anulado'
                  ? 'Esta deuda está anulada.'
                  : r.saldoPendiente <= 0
                    ? 'Esta deuda ya está pagada.'
                    : 'Registrar un pago de esta deuda'
              }
              onClick={() => editor.requestPago(r)}
            >
              Registrar pago
            </ActionButton>
            {isAdmin && r.estado !== 'Anulado' && (
              <ActionButton
                icon="power"
                tone="warning"
                type="button"
                aria-label={`Anular deuda ${r.id}`}
                aria-haspopup="dialog"
                disabled={editor.isBusy}
                onClick={() => editor.requestAnular(r)}
              >
                Anular deuda
              </ActionButton>
            )}
          </>
        )}
      />
      <DeudaDialog editor={editor} token={token} isAdmin={isAdmin} />
    </PaginaFinanciera>
  )
}
