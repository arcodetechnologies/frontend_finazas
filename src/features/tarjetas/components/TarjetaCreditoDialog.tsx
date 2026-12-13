import { useState } from 'react'
import { EditorModal } from '../../../shared/ui/EditorModal'
import { ConfirmarAccion } from '../../finanzas/components/ConfirmarAccion'
import { OperacionForm } from '../../finanzas/components/OperacionForm'
import { Campo } from '../../finanzas/components/CamposFinancieros'
import { texto } from '../../finanzas/formValues'
import type { TarjetaCreditoEditorState } from '../hooks/useTarjetaCreditoEditor'

export function TarjetaCreditoDialog({ editor }: { editor: TarjetaCreditoEditorState }) {
  const [pending, setPending] = useState(false)
  const { mode, selected } = editor
  if (mode === 'closed') return null
  const deleting = mode === 'extra'
  const resetting = mode === 'estado'
  return (
    <EditorModal
      editor={editor}
      title={
        resetting
          ? 'Reiniciar gastos de la tarjeta'
          : deleting
            ? 'Eliminar tarjeta'
            : selected
              ? 'Editar tarjeta'
              : 'Nueva tarjeta de crédito'
      }
      description={
        resetting
          ? 'Confirma el cierre del período después de pagar la tarjeta.'
          : deleting
            ? 'Revisa la tarjeta antes de confirmar.'
            : 'Identifica la tarjeta para asignarle sus consumos.'
      }
      onClose={editor.close}
      busy={editor.isBusy || pending}

      returnFocusId="nueva-tarjeta"
    >
      {resetting && selected ? (
        <ConfirmarAccion
          message={
            <>
              ¿Ya pagaste <strong>{selected.nombre}</strong> y quieres reiniciar sus gastos?
            </>
          }
          hint="Se cerrarán todos los consumos actuales de esta tarjeta, incluidos los que no se ven por los filtros. El historial se conserva y los nuevos gastos empiezan otro período."
          confirmLabel="Sí, reiniciar gastos"
          busy={editor.isBusy}
          error={editor.error}
          onConfirm={editor.handleReiniciar}
          onClose={editor.close}
        />
      ) : deleting && selected ? (
        <ConfirmarAccion
          message={
            <>
              ¿Quieres eliminar <strong>{selected.nombre}</strong> de {selected.banco}?
            </>
          }
          hint="Dejará de estar disponible para nuevos consumos. Los movimientos anteriores y sus importes se conservan en el historial."
          confirmLabel="Sí, eliminar tarjeta"
          danger
          busy={editor.isBusy}
          error={editor.error}
          onConfirm={editor.handleEliminar}
          onClose={editor.close}
        />
      ) : (
        <OperacionForm
          label={selected ? 'Guardar cambios' : 'Guardar tarjeta'}
          onPendingChange={setPending}
          onCancel={editor.close}
          onSubmit={async (data) => {
            const ultimos = texto(data, 'ultimosCuatroDigitos')
            if (ultimos && !/^[0-9]{4}$/.test(ultimos))
              throw new Error('Indica únicamente los últimos cuatro dígitos.')
            await editor.handleSave({
              nombre: texto(data, 'nombre'),
              banco: texto(data, 'banco'),
              ultimosCuatroDigitos: ultimos || null,
            })
          }}
        >
          <Campo name="nombre" label="Nombre de la tarjeta *">
            <input
              id="nombre"
              name="nombre"
              required
              maxLength={80}
              defaultValue={selected?.nombre}
              placeholder="Ej. BAC personal"
              data-modal-autofocus
            />
          </Campo>
          <Campo name="banco" label="Banco o entidad *">
            <input
              id="banco"
              name="banco"
              required
              maxLength={80}
              defaultValue={selected?.banco}
              placeholder="Ej. BAC, Mutual, Banco Nacional"
            />
          </Campo>
          <Campo name="ultimosCuatroDigitos" label="Últimos cuatro dígitos (opcional)">
            <input
              id="ultimosCuatroDigitos"
              name="ultimosCuatroDigitos"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              defaultValue={selected?.ultimosCuatroDigitos ?? ''}
              placeholder="1234"
              autoComplete="off"
            />
          </Campo>
        </OperacionForm>
      )}
    </EditorModal>
  )
}
