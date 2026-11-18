import { ActionButton } from '../../../shared/ui/ActionButton'
import { DirectorioFinanciero } from '../../finanzas/components/DirectorioFinanciero'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import type { TransferenciaEditorState } from '../hooks/useTransferenciaEditor'

export function TransferenciasDirectory({
  editor,
  isAdmin,
}: {
  editor: TransferenciaEditorState
  isAdmin: boolean
}) {
  return (
    <DirectorioFinanciero
      directory={editor.directory}
      ariaLabel="Directorio de transferencias"
      estados={['Completado', 'Anulado']}
      selectedId={editor.selected?.id}
      onSelect={editor.selectTransferencia}
      onEdit={(row) => row.estado !== 'Anulado' && editor.editTransferencia(row)}
      canEdit={(row) => row.estado !== 'Anulado'}
      disabled={editor.isBusy}
      resumen="Transferido vigente en este filtro"
      columns={[
        { label: 'Fecha', kind: 'date', value: (r) => formatearFecha(r.fechaTransferencia) },
        {
          label: 'Origen → Destino',
          kind: 'primary',
          value: (r) => (
            <>
              {r.cuentaOrigen} → {r.cuentaDestino}
              <small>{r.descripcion}</small>
            </>
          ),
        },
        { label: 'Monto', kind: 'money', value: (r) => formatearMoneda(r.monto) },
        { label: 'Estado', kind: 'status', value: (r) => r.estado },
      ]}
      acciones={(row) =>
        isAdmin && row.estado !== 'Anulado' ? (
          <ActionButton
            icon="power"
            tone="warning"

            aria-label={`Anular transferencia ${row.id}`}
            onClick={() => editor.requestAnular(row)}
            disabled={editor.isBusy}
          >
            Anular
          </ActionButton>
        ) : null
      }
    />
  )
}
