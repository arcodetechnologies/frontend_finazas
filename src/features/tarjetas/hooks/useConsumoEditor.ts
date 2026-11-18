import { anularRegistro, crearRegistro, editarRegistro } from '../../finanzas/api/finanzasApi'
import {
  useFinancieroEditor,
  type DirectorioFinancieroState,
} from '../../finanzas/hooks/useFinancieroEditor'
import type { Consumo, GuardarConsumo } from '../types'

export function useConsumoEditor(
  token: string,
  directory: DirectorioFinancieroState<Consumo>,
  onSaved: () => void = () => undefined,
) {
  const editor = useFinancieroEditor<Consumo>(() => {
    directory.reload()
    onSaved()
  })

  async function handleSave(data: GuardarConsumo, operacionId: string) {
    const editing = editor.mode === 'edit' && editor.selected !== null
    await editor.run(
      async () => {
        if (editing) {
          await editarRegistro(token, '/tarjetas', editor.selected!.id, data)
        } else {
          await crearRegistro(token, '/tarjetas', { operacionId, ...data })
        }
      },
      editing ? 'Los datos del consumo se actualizaron.' : 'Consumo registrado correctamente.',
      { requiresSelection: editing, throwOnError: true },
    )
  }

  async function handleAnular(motivo: string) {
    await editor.run(
      () => anularRegistro(token, `/tarjetas/${editor.selected!.id}`, motivo),
      'Consumo anulado; el original permanece en el historial.',
    )
  }

  return {
    ...editor,
    directory,
    newConsumo: () => editor.open('create', null),
    selectConsumo: (row: Consumo) => editor.open('view', row),
    editConsumo: (row: Consumo) => editor.open('edit', row),
    requestAnular: (row: Consumo) => editor.open('anular', row),
    handleSave,
    handleAnular,
  }
}

export type ConsumoEditorState = ReturnType<typeof useConsumoEditor>
