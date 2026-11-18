import { ActionButton } from '../../../shared/ui/ActionButton'
import { DirectorioFinanciero } from '../../finanzas/components/DirectorioFinanciero'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { estadosPrestamo } from '../types'
import type { PrestamoEditorState } from '../hooks/usePrestamoEditor'

export function PrestamosDirectory({
  editor,
  isAdmin,
}: {
  editor: PrestamoEditorState
  isAdmin: boolean
}) {
  return (
    <DirectorioFinanciero
      directory={editor.directory}
      ariaLabel="Directorio de préstamos"
      estados={[...estadosPrestamo]}
      selectedId={editor.selected?.id}
      onSelect={editor.selectPrestamo}
      onEdit={(row) => row.estado !== 'Cancelado' && editor.editPrestamo(row)}
      canEdit={(row) => row.estado !== 'Cancelado'}
      disabled={editor.isBusy}
      resumen="Saldo pendiente del filtro"
      columns={[
        { label: 'Fecha', kind: 'date', value: (r) => formatearFecha(r.fechaPrestamo) },
        {
          label: 'Destinatario',
          kind: 'primary',
          value: (r) => (
            <>
              {r.destinatario}
              <small>{r.nombreCuenta}</small>
            </>
          ),
        },
        { label: 'Monto', kind: 'money', value: (r) => formatearMoneda(r.monto) },
        { label: 'Pendiente', kind: 'money', value: (r) => formatearMoneda(r.saldoPendiente) },
        { label: 'Estado', kind: 'status', value: (r) => r.estado },
      ]}
      acciones={(row) => (
        <>
          <ActionButton
            icon="incoming"
            tone="positive"
            aria-label={`Registrar abono al préstamo ${row.id}`}
            aria-haspopup="dialog"
            disabled={editor.isBusy || row.estado === 'Cancelado' || row.saldoPendiente <= 0}
            title={
              row.estado === 'Cancelado'
                ? 'Este préstamo está cancelado.'
                : row.saldoPendiente <= 0
                  ? 'Este préstamo ya no tiene saldo pendiente.'
                  : 'Registrar un abono de este préstamo'
            }
            onClick={() => editor.requestAbono(row)}
          >
            Registrar abono
          </ActionButton>
          {isAdmin && row.estado !== 'Cancelado' && row.saldoPendiente === row.monto && (
            <ActionButton
              icon="trash"
              tone="danger"
              aria-label={`Cancelar préstamo ${row.id}`}
              aria-haspopup="dialog"
              onClick={() => editor.requestCancelar(row)}
              disabled={editor.isBusy}
            >
              Cancelar
            </ActionButton>
          )}
        </>
      )}
    />
  )
}
