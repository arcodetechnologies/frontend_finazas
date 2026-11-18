import { anularRegistro, crearRegistro, editarRegistro } from '../../finanzas/api/finanzasApi'
import {
  useFinancieroEditor,
  type DirectorioFinancieroState,
} from '../../finanzas/hooks/useFinancieroEditor'
import type { Gasto, GuardarGasto } from '../types'

export function useGastoEditor(
  token: string,
  directory: DirectorioFinancieroState<Gasto>,
  onSaved: () => void,
) {
  const editor = useFinancieroEditor<Gasto>(() => {
    directory.reload()
    onSaved()
  })

  async function handleSave(data: GuardarGasto, operacionId: string) {
    const editing = editor.mode === 'edit' && editor.selected !== null
    await editor.run(
      async () => {
        if (editing) {
          await editarRegistro(token, '/gastos', editor.selected!.id, data)
        } else {
          await crearRegistro(token, '/gastos', { operacionId, ...data })
        }
      },
      editing
        ? 'Los datos del gasto se actualizaron y la cuenta fue ajustada.'
        : 'Gasto registrado correctamente.',
      { requiresSelection: editing, throwOnError: true },
    )
  }

  async function handleAnular(motivo: string) {
    await editor.run(
      () => anularRegistro(token, `/gastos/${editor.selected!.id}`, motivo),
      'Gasto anulado y dinero reintegrado a la cuenta.',
    )
  }

  return {
    ...editor,
    directory,
    newGasto: () => editor.open('create', null),
    selectGasto: (gasto: Gasto) => editor.open('view', gasto),
    editGasto: (gasto: Gasto) => editor.open('edit', gasto),
    requestAnular: (gasto: Gasto) => editor.open('anular', gasto),
    handleSave,
    handleAnular,
  }
}

export type GastoEditorState = ReturnType<typeof useGastoEditor>
