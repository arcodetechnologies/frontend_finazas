import { ActionButton } from '../../../shared/ui/ActionButton'
import { DirectorioFinanciero } from '../../finanzas/components/DirectorioFinanciero'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { categoriasGasto } from '../types'
import type { GastoEditorState } from '../hooks/useGastoEditor'

export function GastosDirectory({
  editor,
  isAdmin,
}: {
  editor: GastoEditorState
  isAdmin: boolean
}) {
  return (
    <DirectorioFinanciero
      directory={editor.directory}
      ariaLabel="Directorio de gastos"
      estados={['Activo', 'Anulado']}
      categorias={categoriasGasto.map((value) => ({ value, label: value }))}
      selectedId={editor.selected?.id}
      onSelect={editor.selectGasto}
      onEdit={(row) => !row.anulado && editor.editGasto(row)}
      canEdit={(row) => !row.anulado}
      disabled={editor.isBusy}
      resumen="Gastos vigentes del filtro"
      columns={[
        { label: 'Fecha', kind: 'date', value: (r) => formatearFecha(r.fechaGasto) },
        {
          label: 'Concepto',
          kind: 'primary',
          value: (r) => (
            <>
              {r.descripcion}
              <small>
                {r.tipoGasto} · {r.nombreCuenta}
              </small>
            </>
          ),
        },
        { label: 'Monto', kind: 'money', value: (r) => formatearMoneda(r.montoGasto) },
        { label: 'Estado', kind: 'status', value: (r) => (r.anulado ? 'Anulado' : 'Activo') },
      ]}
      acciones={(row) =>
        isAdmin && !row.anulado ? (
          <ActionButton
            icon="power"
            tone="warning"

            aria-label={`Anular gasto ${row.id}`}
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
