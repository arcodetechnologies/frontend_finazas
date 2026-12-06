import { editarAbono, eliminarAbono, registrarAbono, registrarAbonoCliente } from '../api/abonosApi'
import { useFinancieroEditor } from '../../finanzas/hooks/useFinancieroEditor'
import type { Abono, RegistrarAbono, RegistrarAbonoCliente, EditarAbono } from '../types'
import type { useAbonosDirectory } from './useAbonosDirectory'

type AbonosDirectory = ReturnType<typeof useAbonosDirectory>

export function useAbonoEditor(token: string, directory: AbonosDirectory, onSaved: () => void) {
  const editor = useFinancieroEditor<Abono>(() => {
    directory.reload()
    onSaved()
  })

  async function handleSave(data: RegistrarAbono) {
    await editor.run(
      () => registrarAbono(token, data),
      'Abono registrado. El trabajo y la cuenta se actualizaron.',
      { requiresSelection: false, throwOnError: true },
    )
  }

  async function handleSaveCliente(data: RegistrarAbonoCliente) {
    await editor.run(
      () => registrarAbonoCliente(token, data),
      'Abono distribuido entre los trabajos del cliente. Los saldos y la cuenta se actualizaron.',
      { requiresSelection: false, throwOnError: true },
    )
  }

  async function handleAnular(motivo: string) {
    await editor.run(
      () => eliminarAbono(token, editor.selected!.id, motivo),
      'Abono eliminado de la base de datos. Los saldos se actualizaron.',
    )
  }
  async function handleEdit(data: EditarAbono) {
    await editor.run(
      () => editarAbono(token, editor.selected!.id, data),
      'Abono actualizado. El saldo del trabajo y la cuenta se actualizaron.',
      { throwOnError: true },
    )
  }

  return {
    ...editor,
    directory,
    newAbono: () => editor.open('create', null),
    selectAbono: (abono: Abono) => editor.open('view', abono),
    editAbono: (abono: Abono) => {
      if (!abono.anulado) editor.open('edit', abono)
    },
    requestAnular: (abono: Abono) => editor.open('anular', abono),
    handleSave,
    handleSaveCliente,
    handleAnular,
    handleEdit,
  }
}

export type AbonoEditorState = ReturnType<typeof useAbonoEditor>
