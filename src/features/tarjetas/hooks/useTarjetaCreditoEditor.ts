import { useFinancieroEditor } from '../../finanzas/hooks/useFinancieroEditor'
import { guardarTarjeta, eliminarTarjeta } from '../api'
import type { GuardarTarjetaCredito, TarjetaCredito } from '../types'

export function useTarjetaCreditoEditor(token: string, onSaved: () => void) {
  const editor = useFinancieroEditor<TarjetaCredito>(onSaved)
  async function handleSave(data: GuardarTarjetaCredito) {
    const editing = editor.mode === 'edit' && editor.selected !== null
    await editor.run(
      () => guardarTarjeta(token, data, editing ? editor.selected!.id : undefined),
      editing ? 'Tarjeta actualizada correctamente.' : 'Tarjeta agregada correctamente.',
      { requiresSelection: editing, throwOnError: true },
    )
  }
  async function handleEliminar() {
    await editor.run(
      () => eliminarTarjeta(token, editor.selected!.id),
      'Tarjeta eliminada. Sus consumos anteriores se conservan.',
    )
  }
  return {
    ...editor,
    handleSave,
    handleEliminar,
    nueva: () => editor.open('create', null),
    editar: (tarjeta: TarjetaCredito) => editor.open('edit', tarjeta),
    eliminar: (tarjeta: TarjetaCredito) => editor.open('extra', tarjeta),
  }
}
export type TarjetaCreditoEditorState = ReturnType<typeof useTarjetaCreditoEditor>
