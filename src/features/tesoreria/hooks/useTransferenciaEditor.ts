import { anularRegistro, crearRegistro, editarRegistro } from '../../finanzas/api/finanzasApi'
import {
  useFinancieroEditor,
  type DirectorioFinancieroState,
} from '../../finanzas/hooks/useFinancieroEditor'
import type { GuardarTransferencia, Transferencia } from '../types'

export function useTransferenciaEditor(
  token: string,
  directory: DirectorioFinancieroState<Transferencia>,
  onSaved: () => void,
) {
  const editor = useFinancieroEditor<Transferencia>(() => {
    directory.reload()
    onSaved()
  })

  async function handleSave(data: GuardarTransferencia, operacionId: string) {
    const editing = editor.mode === 'edit' && editor.selected !== null
    await editor.run(
      async () => {
        if (editing) {
          await editarRegistro(token, '/transferencias', editor.selected!.id, data)
        } else {
          await crearRegistro(token, '/transferencias', { operacionId, ...data })
        }
      },
      editing
        ? 'Los datos de la transferencia se actualizaron.'
        : 'Transferencia registrada correctamente.',
      { requiresSelection: editing, throwOnError: true },
    )
  }

  async function handleAnular(motivo: string) {
    await editor.run(
      () => anularRegistro(token, `/transferencias/${editor.selected!.id}`, motivo),
      'Transferencia anulada; ambos saldos fueron revertidos.',
    )
  }

  return {
    ...editor,
    directory,
    newTransferencia: () => editor.open('create', null),
    selectTransferencia: (row: Transferencia) => editor.open('view', row),
    editTransferencia: (row: Transferencia) => editor.open('edit', row),
    requestAnular: (row: Transferencia) => editor.open('anular', row),
    handleSave,
    handleAnular,
  }
}

export type TransferenciaEditorState = ReturnType<typeof useTransferenciaEditor>
