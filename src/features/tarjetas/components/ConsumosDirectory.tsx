import { ActionButton } from '../../../shared/ui/ActionButton'
import { DirectorioFinanciero } from '../../finanzas/components/DirectorioFinanciero'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { estadosConsumo, nombreTarjeta } from '../types'
import type { TarjetaCredito } from '../types'
import type { ConsumoEditorState } from '../hooks/useConsumoEditor'

export function ConsumosDirectory({
  editor,
  isAdmin,
  tarjetas,
}: {
  editor: ConsumoEditorState
  isAdmin: boolean
  tarjetas: TarjetaCredito[]
}) {
  return (
    <DirectorioFinanciero
      directory={editor.directory}
      ariaLabel="Directorio de consumos de tarjeta"
      estados={[...estadosConsumo]}
      categorias={tarjetas.map((t) => ({
        value: t.codigo,
        label: `${t.nombre}${t.eliminada ? ' (eliminada)' : ''}`,
      }))}
      selectedId={editor.selected?.id}
      onSelect={editor.selectConsumo}
      onEdit={(row) => !row.anulado && editor.editConsumo(row)}
      canEdit={(row) => !row.anulado}
      disabled={editor.isBusy}
      resumen="Pendiente por pagar del filtro"
      columns={[
        { label: 'Fecha', kind: 'date', value: (r) => formatearFecha(r.fechaConsumo) },
        {
          label: 'Comercio',
          kind: 'primary',
          value: (r) => (
            <>
              {r.descripcionComercio}
              <small>
                {nombreTarjeta(r.tipoTarjeta, r.nombreTarjeta, r.tarjetaEliminada)} ·{' '}
                {r.detalleAsignacion ?? 'Sin asignación'}
              </small>
              {r.anulado && <small>Consumo anulado · conservado en el historial</small>}
            </>
          ),
        },
        { label: 'Monto', kind: 'money', value: (r) => formatearMoneda(r.monto) },
        {
          label: 'Estado',
          value: (r) =>
            r.anulado ? (
              '—'
            ) : (
              <span className={`gestion-badge state-${r.estado.toLowerCase()}`}>{r.estado}</span>
            ),
        },
      ]}
      acciones={(row) =>
        isAdmin && !row.anulado ? (
          <ActionButton
            icon="power"
            tone="warning"

            aria-label={`Anular consumo ${row.id}`}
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
